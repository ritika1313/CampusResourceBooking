from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_time
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminUser
from resources.models import Resource
from .models import Booking, StudentGroup, TimetableEntry
from .serializers import BookingSerializer, StudentGroupSerializer, TimetableSerializer
from .services import check_booking_conflicts, has_started

User = get_user_model()


class BookingListCreateView(generics.ListCreateAPIView):

    serializer_class = BookingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        base_qs = Booking.objects.select_related(
            'resource',
            'requested_by',
            'faculty',
            'student_group',
            'reviewed_by',
        )

        if user.is_staff or user.role == 'ADMIN':
            queryset = base_qs
        elif user.role == 'FACULTY':
            queryset = base_qs.filter(Q(requested_by=user) | Q(faculty=user))
        else:
            queryset = base_qs.filter(requested_by=user)

        status_param = self.request.query_params.get('status')
        resource_param = self.request.query_params.get('resource')
        date_param = parse_date(self.request.query_params.get('date', ''))

        if status_param:
            queryset = queryset.filter(status=status_param)
        if resource_param and resource_param.isdigit():
            queryset = queryset.filter(resource_id=int(resource_param))
        if date_param:
            queryset = queryset.filter(date=date_param)

        return queryset

    def perform_create(self, serializer):
        serializer.save(requested_by=self.request.user)


class BookingReviewView(APIView):

    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        action = request.data.get('action')
        rejection_reason = request.data.get('rejection_reason', '')

        if action not in ['APPROVE', 'REJECT']:
            return Response(
                {'error': 'Action must be APPROVE or REJECT.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            try:
                booking = Booking.objects.select_for_update().select_related('resource').get(pk=pk)
            except Booking.DoesNotExist:
                return Response(
                    {'error': 'Booking not found.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Approve works on pending bookings only.
            # Reject works on pending bookings and also on approved ones (to revoke them).
            allowed = ['PENDING'] if action == 'APPROVE' else ['PENDING', 'APPROVED']
            if booking.status not in allowed:
                done = 'approved' if action == 'APPROVE' else 'rejected'
                return Response(
                    {'error': f'A {booking.status.lower()} booking cannot be {done}.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if action == 'APPROVE':
                if has_started(booking.date, booking.start_time):
                    return Response(
                        {'error': 'This booking has already started, so it can no longer be approved. Please reject it.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if not booking.resource.is_active:
                    return Response(
                        {'error': 'Cannot approve a booking for an inactive resource.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                conflicts = check_booking_conflicts(
                    resource=booking.resource,
                    date=booking.date,
                    start_time=booking.start_time,
                    end_time=booking.end_time,
                    faculty=booking.faculty,
                    student_group=booking.student_group,
                    exclude_booking_id=booking.id,
                )

                if conflicts:
                    return Response(
                        {
                            'error': 'Booking cannot be approved due to scheduling conflicts.',
                            'conflicts': conflicts,
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                booking.status = 'APPROVED'
            else:
                if not str(rejection_reason).strip():
                    return Response(
                        {'error': 'Please provide a rejection reason.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                booking.status = 'REJECTED'
                booking.rejection_reason = str(rejection_reason).strip()

            booking.reviewed_by = request.user
            booking.reviewed_at = timezone.now()
            booking.save()

        return Response(
            {
                'message': f'Booking {booking.status.lower()} successfully.',
                'booking': BookingSerializer(booking).data,
            },
            status=status.HTTP_200_OK,
        )


class BookingCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        try:
            booking = Booking.objects.get(
                pk=pk,
                requested_by=request.user,
            )
        except Booking.DoesNotExist:
            return Response(
                {'error': 'Booking not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if booking.status != 'PENDING':
            return Response(
                {'error': 'Only pending bookings can be cancelled.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.status = 'CANCELLED'
        booking.save(update_fields=['status', 'updated_at'])

        return Response(
            {'message': 'Booking cancelled successfully.'},
            status=status.HTTP_200_OK,
        )


class StudentGroupListView(generics.ListAPIView):
    queryset = StudentGroup.objects.filter(is_active=True).order_by('department', 'year', 'code')
    serializer_class = StudentGroupSerializer
    permission_classes = [IsAuthenticated]


class AdminStudentGroupListCreateView(generics.ListCreateAPIView):
    queryset = StudentGroup.objects.all().order_by('-is_active', 'department', 'year', 'code')
    serializer_class = StudentGroupSerializer
    permission_classes = [IsAdminUser]


class AdminStudentGroupDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = StudentGroup.objects.all()
    serializer_class = StudentGroupSerializer
    permission_classes = [IsAdminUser]

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=['is_active'])


class TimetableListView(generics.ListAPIView):
    serializer_class = TimetableSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = TimetableEntry.objects.filter(
            is_active=True
        ).select_related('resource', 'faculty', 'student_group')

        resource_id = self.request.query_params.get('resource')
        faculty_id = self.request.query_params.get('faculty')
        date_param = parse_date(self.request.query_params.get('date', ''))

        if resource_id and resource_id.isdigit():
            queryset = queryset.filter(resource_id=int(resource_id))
        if faculty_id and faculty_id.isdigit():
            queryset = queryset.filter(faculty_id=int(faculty_id))
        if date_param:
            queryset = queryset.filter(date=date_param)

        return queryset


class AdminTimetableListCreateView(generics.ListCreateAPIView):
    queryset = TimetableEntry.objects.all().select_related(
        'resource', 'faculty', 'student_group'
    ).order_by('-is_active', 'date', 'start_time')
    serializer_class = TimetableSerializer
    permission_classes = [IsAdminUser]


class AdminTimetableDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = TimetableEntry.objects.all().select_related(
        'resource', 'faculty', 'student_group'
    )
    serializer_class = TimetableSerializer
    permission_classes = [IsAdminUser]

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=['is_active'])


class AdminDashboardView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        resource_usage = list(
            Resource.objects.annotate(
                total_requests=Count('bookings'),
                approved_count=Count('bookings', filter=Q(bookings__status='APPROVED')),
                pending_count=Count('bookings', filter=Q(bookings__status='PENDING')),
            )
            .values('id', 'name', 'resource_type', 'is_active', 'total_requests', 'approved_count', 'pending_count')
            .order_by('-total_requests', 'name')
        )

        data = {
            'total_resources': Resource.objects.count(),
            'active_resources': Resource.objects.filter(is_active=True).count(),
            'total_bookings': Booking.objects.count(),
            'pending_bookings': Booking.objects.filter(status='PENDING').count(),
            'approved_bookings': Booking.objects.filter(status='APPROVED').count(),
            'rejected_bookings': Booking.objects.filter(status='REJECTED').count(),
            'cancelled_bookings': Booking.objects.filter(status='CANCELLED').count(),
            'total_users': User.objects.filter(is_active=True).count(),
            'student_count': User.objects.filter(is_active=True, role='STUDENT').count(),
            'faculty_count': User.objects.filter(is_active=True, role='FACULTY').count(),
            'active_student_groups': StudentGroup.objects.filter(is_active=True).count(),
            'active_timetable_entries': TimetableEntry.objects.filter(is_active=True).count(),
            'resource_usage': resource_usage,
        }

        return Response(data, status=status.HTTP_200_OK)


def _get_resource_schedule(resource, booking_date):
    """Return approved bookings and active timetable slots for a resource on a given date."""
    schedule = []
    for b in Booking.objects.filter(
        resource=resource,
        date=booking_date,
        status='APPROVED',
    ).order_by('start_time'):
        schedule.append({
            'id': f'booking-{b.id}',
            'source': 'booking',
            'subject': b.subject,
            'start_time': str(b.start_time),
            'end_time': str(b.end_time),
        })

    for t in TimetableEntry.objects.filter(
        resource=resource,
        date=booking_date,
        is_active=True,
    ).order_by('start_time'):
        schedule.append({
            'id': f'timetable-{t.id}',
            'source': 'timetable',
            'subject': t.subject,
            'start_time': str(t.start_time),
            'end_time': str(t.end_time),
        })

    schedule.sort(key=lambda item: item['start_time'])
    return schedule


class ResourceScheduleView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        resource_id = request.query_params.get('resource')
        booking_date = parse_date(request.query_params.get('date', ''))

        if not resource_id or not booking_date:
            return Response(
                {'error': 'Please provide both resource and date.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            resource = Resource.objects.get(pk=resource_id, is_active=True)
        except (Resource.DoesNotExist, ValueError):
            return Response(
                {'error': 'Active resource not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        return Response(
            {
                'resource_id': resource.id,
                'resource': resource.name,
                'date': str(booking_date),
                'schedule': _get_resource_schedule(resource, booking_date),
            },
            status=status.HTTP_200_OK,
        )


class ResourceAvailabilityView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        resource_id = request.query_params.get('resource')
        booking_date = parse_date(request.query_params.get('date', ''))
        start_time = parse_time(request.query_params.get('start_time', ''))
        end_time = parse_time(request.query_params.get('end_time', ''))
        faculty_id = request.query_params.get('faculty')
        student_group_id = request.query_params.get('student_group')

        if not all([resource_id, booking_date, start_time, end_time]):
            return Response(
                {'error': 'Please provide resource, date, start_time and end_time.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if end_time <= start_time:
            return Response(
                {'error': 'End time must be later than start time.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking_date < timezone.localdate():
            return Response(
                {'error': 'Date cannot be in the past.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            resource = Resource.objects.get(pk=resource_id, is_active=True)
        except (Resource.DoesNotExist, ValueError):
            return Response(
                {'error': 'Active resource not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        faculty = None
        if faculty_id:
            try:
                faculty = User.objects.get(pk=faculty_id, role='FACULTY', is_active=True)
            except (User.DoesNotExist, ValueError):
                return Response(
                    {'error': 'Active faculty member not found.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        student_group = None
        if student_group_id:
            try:
                student_group = StudentGroup.objects.get(pk=student_group_id, is_active=True)
            except (StudentGroup.DoesNotExist, ValueError):
                return Response(
                    {'error': 'Active student group not found.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        conflicts = check_booking_conflicts(
            resource=resource,
            date=booking_date,
            start_time=start_time,
            end_time=end_time,
            faculty=faculty,
            student_group=student_group,
        )

        # A slot that has already started today cannot be booked, but we still
        # list the real clashes (e.g. a makeup class) instead of returning an error.
        if has_started(booking_date, start_time):
            conflicts.append('This start time has already passed today.')

        schedule = _get_resource_schedule(resource, booking_date)

        return Response(
            {
                'resource_id': resource.id,
                'resource': resource.name,
                'date': str(booking_date),
                'start_time': str(start_time),
                'end_time': str(end_time),
                'available': len(conflicts) == 0,
                'conflicts': conflicts,
                'schedule': schedule,
            },
            status=status.HTTP_200_OK,
        )
