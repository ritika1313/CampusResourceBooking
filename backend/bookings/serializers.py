from django.utils import timezone
from rest_framework import serializers

from .models import Booking, StudentGroup, TimetableEntry
from .services import check_booking_conflicts


def _user_display_name(user):
    if not user:
        return None
    return user.get_full_name().strip() or user.username


class StudentGroupSerializer(serializers.ModelSerializer):

    class Meta:
        model = StudentGroup
        fields = [
            'id',
            'name',
            'code',
            'department',
            'year',
            'section',
            'strength',
            'is_active',
        ]
        read_only_fields = ['id']

    def validate_year(self, value):
        if value < 1:
            raise serializers.ValidationError('Year must be at least 1.')
        return value


class BookingSerializer(serializers.ModelSerializer):
    resource_name = serializers.CharField(source='resource.name', read_only=True)
    resource_location = serializers.CharField(source='resource.location', read_only=True)
    resource_type = serializers.CharField(source='resource.resource_type', read_only=True)
    resource_capacity = serializers.IntegerField(source='resource.capacity', read_only=True)
    requested_by_name = serializers.SerializerMethodField()
    requested_by_role = serializers.CharField(source='requested_by.role', read_only=True)
    faculty_name = serializers.SerializerMethodField()
    student_group_name = serializers.SerializerMethodField()
    student_group_code = serializers.SerializerMethodField()
    reviewed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id',
            'resource',
            'resource_name',
            'resource_location',
            'resource_type',
            'resource_capacity',
            'requested_by',
            'requested_by_name',
            'requested_by_role',
            'faculty',
            'faculty_name',
            'student_group',
            'student_group_name',
            'student_group_code',
            'subject',
            'purpose',
            'date',
            'start_time',
            'end_time',
            'status',
            'reviewed_by',
            'reviewed_by_name',
            'reviewed_at',
            'rejection_reason',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'requested_by',
            'status',
            'reviewed_by',
            'reviewed_at',
            'rejection_reason',
            'created_at',
            'updated_at',
        ]

    def get_requested_by_name(self, obj):
        return _user_display_name(obj.requested_by)

    def get_faculty_name(self, obj):
        return _user_display_name(obj.faculty)

    def get_student_group_name(self, obj):
        return obj.student_group.name if obj.student_group else None

    def get_student_group_code(self, obj):
        return obj.student_group.code if obj.student_group else None

    def get_reviewed_by_name(self, obj):
        return _user_display_name(obj.reviewed_by)

    def validate(self, attrs):
        resource = attrs.get('resource', getattr(self.instance, 'resource', None))
        faculty = attrs.get('faculty', getattr(self.instance, 'faculty', None))
        student_group = attrs.get('student_group', getattr(self.instance, 'student_group', None))
        date = attrs.get('date', getattr(self.instance, 'date', None))
        start_time = attrs.get('start_time', getattr(self.instance, 'start_time', None))
        end_time = attrs.get('end_time', getattr(self.instance, 'end_time', None))

        request = self.context.get('request')
        if (
            self.instance is None
            and faculty is None
            and request is not None
            and request.user.is_authenticated
            and request.user.role == 'FACULTY'
        ):
            faculty = request.user
            attrs['faculty'] = faculty

        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError({
                'end_time': 'End time must be later than start time.'
            })

        today = timezone.localdate()
        now_time = timezone.localtime().time()

        if date and date < today:
            raise serializers.ValidationError({
                'date': 'Booking date cannot be in the past.'
            })

        if date == today and start_time and start_time <= now_time:
            raise serializers.ValidationError({
                'start_time': 'Start time cannot be in the past for today.'
            })

        if resource and not resource.is_active:
            raise serializers.ValidationError({
                'resource': 'This resource is currently inactive.'
            })

        if student_group and not student_group.is_active:
            raise serializers.ValidationError({
                'student_group': 'This student group is currently inactive.'
            })

        if faculty is not None:
            if not faculty.is_active or faculty.role != 'FACULTY':
                raise serializers.ValidationError({
                    'faculty': 'Selected user must be an active faculty member.'
                })

        conflicts = check_booking_conflicts(
            resource=resource,
            date=date,
            start_time=start_time,
            end_time=end_time,
            faculty=faculty,
            student_group=student_group,
            exclude_booking_id=self.instance.id if self.instance else None,
        )

        if conflicts:
            raise serializers.ValidationError({
                'booking_conflicts': conflicts
            })

        return attrs


class TimetableSerializer(serializers.ModelSerializer):
    resource_name = serializers.CharField(source='resource.name', read_only=True)
    resource_location = serializers.CharField(source='resource.location', read_only=True)
    faculty_name = serializers.SerializerMethodField()
    faculty_username = serializers.CharField(source='faculty.username', read_only=True)
    group_name = serializers.CharField(source='student_group.name', read_only=True)
    group_code = serializers.CharField(source='student_group.code', read_only=True)

    class Meta:
        model = TimetableEntry
        fields = [
            'id',
            'resource',
            'resource_name',
            'resource_location',
            'faculty',
            'faculty_name',
            'faculty_username',
            'student_group',
            'group_name',
            'group_code',
            'subject',
            'class_type',
            'date',
            'start_time',
            'end_time',
            'is_active',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def get_faculty_name(self, obj):
        return _user_display_name(obj.faculty)

    def validate(self, attrs):
        resource = attrs.get('resource', getattr(self.instance, 'resource', None))
        faculty = attrs.get('faculty', getattr(self.instance, 'faculty', None))
        student_group = attrs.get('student_group', getattr(self.instance, 'student_group', None))
        date = attrs.get('date', getattr(self.instance, 'date', None))
        start_time = attrs.get('start_time', getattr(self.instance, 'start_time', None))
        end_time = attrs.get('end_time', getattr(self.instance, 'end_time', None))
        is_active = attrs.get('is_active', getattr(self.instance, 'is_active', True))

        if start_time and end_time and end_time <= start_time:
            raise serializers.ValidationError({
                'end_time': 'End time must be later than start time.'
            })

        if resource and not resource.is_active:
            raise serializers.ValidationError({
                'resource': 'Selected resource is inactive.'
            })

        if student_group and not student_group.is_active:
            raise serializers.ValidationError({
                'student_group': 'Selected student group is inactive.'
            })

        if faculty is not None and (not faculty.is_active or faculty.role != 'FACULTY'):
            raise serializers.ValidationError({
                'faculty': 'Selected user must be an active faculty member.'
            })

        if is_active:
            conflicts = check_booking_conflicts(
                resource=resource,
                date=date,
                start_time=start_time,
                end_time=end_time,
                faculty=faculty,
                student_group=student_group,
                exclude_timetable_id=self.instance.id if self.instance else None,
            )
            if conflicts:
                raise serializers.ValidationError({
                    'booking_conflicts': conflicts
                })

        return attrs
