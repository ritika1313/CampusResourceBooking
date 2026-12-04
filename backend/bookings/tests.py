from datetime import time, timedelta

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from resources.models import Resource
from .models import Booking, StudentGroup, TimetableEntry

User = get_user_model()


class BookingsAPITests(APITestCase):

    def setUp(self):
        self.tomorrow = timezone.localdate() + timedelta(days=1)
        self.yesterday = timezone.localdate() - timedelta(days=1)

        self.student1 = User.objects.create_user(
            username='stu1',
            password='StrongPass123!',
            role='STUDENT',
            first_name='Student',
            last_name='One',
        )
        self.student2 = User.objects.create_user(
            username='stu2',
            password='StrongPass123!',
            role='STUDENT',
            first_name='Student',
            last_name='Two',
        )
        self.faculty = User.objects.create_user(
            username='prof1',
            password='StrongPass123!',
            role='FACULTY',
            first_name='Dr. Priya',
            last_name='Nair',
        )
        self.admin = User.objects.create_user(
            username='admin_b',
            password='StrongPass123!',
            role='ADMIN',
        )

        self.room1 = Resource.objects.create(
            name='Lab 101',
            resource_type='LAB',
            location='Block 34',
            capacity=45,
            is_active=True,
        )
        self.room2 = Resource.objects.create(
            name='Classroom 202',
            resource_type='CLASSROOM',
            location='Block 25',
            capacity=60,
            is_active=True,
        )
        self.inactive_room = Resource.objects.create(
            name='Closed Room',
            resource_type='CLASSROOM',
            location='Block 1',
            capacity=30,
            is_active=False,
        )

        self.group = StudentGroup.objects.create(
            name='B.Tech CSE A',
            code='CSE-A',
            department='CSE',
            year=3,
            section='A',
            strength=45,
            is_active=True,
        )

        self.timetable = TimetableEntry.objects.create(
            resource=self.room1,
            faculty=self.faculty,
            student_group=self.group,
            subject='Operating Systems',
            class_type='REGULAR',
            date=self.tomorrow,
            start_time=time(9, 0),
            end_time=time(10, 0),
            is_active=True,
        )

    def test_booking_create_and_validation(self):
        self.client.force_authenticate(user=self.student1)

        # Past date rejected
        past_res = self.client.post(
            reverse('booking-list-create'),
            {
                'resource': self.room2.id,
                'subject': 'Past Event',
                'purpose': 'Testing',
                'date': str(self.yesterday),
                'start_time': '10:00',
                'end_time': '11:00',
            },
            format='json',
        )
        self.assertEqual(past_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Inactive resource rejected
        inactive_res = self.client.post(
            reverse('booking-list-create'),
            {
                'resource': self.inactive_room.id,
                'subject': 'Inactive Event',
                'purpose': 'Testing',
                'date': str(self.tomorrow),
                'start_time': '10:00',
                'end_time': '11:00',
            },
            format='json',
        )
        self.assertEqual(inactive_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Student passed as faculty rejected
        bad_fac = self.client.post(
            reverse('booking-list-create'),
            {
                'resource': self.room2.id,
                'faculty': self.student2.id,
                'subject': 'Bad Faculty',
                'purpose': 'Testing',
                'date': str(self.tomorrow),
                'start_time': '10:00',
                'end_time': '11:00',
            },
            format='json',
        )
        self.assertEqual(bad_fac.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid student booking with faculty assigned
        ok_res = self.client.post(
            reverse('booking-list-create'),
            {
                'resource': self.room2.id,
                'faculty': self.faculty.id,
                'student_group': self.group.id,
                'subject': 'AI Workshop',
                'purpose': 'Hands-on session',
                'date': str(self.tomorrow),
                'start_time': '11:00',
                'end_time': '12:00',
            },
            format='json',
        )
        self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ok_res.data['status'], 'PENDING')
        self.assertEqual(ok_res.data['requested_by_name'], 'Student One')
        self.assertEqual(ok_res.data['faculty_name'], 'Dr. Priya Nair')

        # Assigned faculty can see the student's booking
        self.client.force_authenticate(user=self.faculty)
        fac_bookings = self.client.get(reverse('booking-list-create'))
        self.assertEqual(len(fac_bookings.data), 1)
        self.assertEqual(fac_bookings.data[0]['subject'], 'AI Workshop')

        # Another student cannot see student1's booking
        self.client.force_authenticate(user=self.student2)
        stu2_bookings = self.client.get(reverse('booking-list-create'))
        self.assertEqual(len(stu2_bookings.data), 0)

    def test_timetable_room_and_faculty_conflicts_and_availability(self):
        self.client.force_authenticate(user=self.student1)

        # Schedule timeline for resource + date
        sched_res = self.client.get(
            reverse('resource-schedule'),
            {'resource': self.room1.id, 'date': str(self.tomorrow)},
        )
        self.assertEqual(sched_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(sched_res.data['schedule']), 1)
        self.assertEqual(sched_res.data['schedule'][0]['subject'], 'Operating Systems')

        # Occupied by timetable
        avail_busy = self.client.get(
            reverse('availability'),
            {
                'resource': self.room1.id,
                'date': str(self.tomorrow),
                'start_time': '09:30',
                'end_time': '10:30',
            },
        )
        self.assertEqual(avail_busy.status_code, status.HTTP_200_OK)
        self.assertFalse(avail_busy.data['available'])
        self.assertEqual(len(avail_busy.data['schedule']), 1)

        # Free slot
        avail_free = self.client.get(
            reverse('availability'),
            {
                'resource': self.room1.id,
                'date': str(self.tomorrow),
                'start_time': '10:00',
                'end_time': '11:00',
            },
        )
        self.assertEqual(avail_free.status_code, status.HTTP_200_OK)
        self.assertTrue(avail_free.data['available'])

        # Faculty submitting booking in another room during their timetable slot fails
        self.client.force_authenticate(user=self.faculty)
        fac_clash = self.client.post(
            reverse('booking-list-create'),
            {
                'resource': self.room2.id,
                'subject': 'Extra Class',
                'purpose': 'Makeup',
                'date': str(self.tomorrow),
                'start_time': '09:00',
                'end_time': '10:00',
            },
            format='json',
        )
        self.assertEqual(fac_clash.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('booking_conflicts', fac_clash.data)

    def test_review_approve_reject_and_double_approval_conflict(self):
        b1 = Booking.objects.create(
            resource=self.room2,
            requested_by=self.student1,
            subject='Request A',
            purpose='A',
            date=self.tomorrow,
            start_time=time(14, 0),
            end_time=time(15, 0),
        )
        b2 = Booking.objects.create(
            resource=self.room2,
            requested_by=self.student2,
            subject='Request B',
            purpose='B',
            date=self.tomorrow,
            start_time=time(14, 30),
            end_time=time(15, 30),
        )
        b3 = Booking.objects.create(
            resource=self.room2,
            requested_by=self.student2,
            subject='Request C',
            purpose='C',
            date=self.tomorrow,
            start_time=time(16, 0),
            end_time=time(17, 0),
        )

        # Student cannot review
        self.client.force_authenticate(user=self.student1)
        forbidden = self.client.patch(
            reverse('booking-review', kwargs={'pk': b1.id}),
            {'action': 'APPROVE'},
            format='json',
        )
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Admin approves Request A
        self.client.force_authenticate(user=self.admin)
        app_a = self.client.patch(
            reverse('booking-review', kwargs={'pk': b1.id}),
            {'action': 'APPROVE'},
            format='json',
        )
        self.assertEqual(app_a.status_code, status.HTTP_200_OK)
        self.assertEqual(app_a.data['booking']['status'], 'APPROVED')

        # Admin cannot approve overlapping Request B
        app_b = self.client.patch(
            reverse('booking-review', kwargs={'pk': b2.id}),
            {'action': 'APPROVE'},
            format='json',
        )
        self.assertEqual(app_b.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('conflicts', app_b.data)

        # Reject requires non-empty reason
        rej_empty = self.client.patch(
            reverse('booking-review', kwargs={'pk': b3.id}),
            {'action': 'REJECT', 'rejection_reason': '   '},
            format='json',
        )
        self.assertEqual(rej_empty.status_code, status.HTTP_400_BAD_REQUEST)

        rej_ok = self.client.patch(
            reverse('booking-review', kwargs={'pk': b3.id}),
            {'action': 'REJECT', 'rejection_reason': 'Room reserved for maintenance.'},
            format='json',
        )
        self.assertEqual(rej_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(
            rej_ok.data['booking']['rejection_reason'],
            'Room reserved for maintenance.',
        )

        # Student can see rejection reason via GET /api/bookings/
        self.client.force_authenticate(user=self.student2)
        stu2_list = self.client.get(reverse('booking-list-create'))
        rejected_row = [r for r in stu2_list.data if r['id'] == b3.id][0]
        self.assertEqual(rejected_row['rejection_reason'], 'Room reserved for maintenance.')

    def test_booking_cancellation_rules(self):
        pending = Booking.objects.create(
            resource=self.room2,
            requested_by=self.student1,
            subject='Cancelable',
            purpose='Test',
            date=self.tomorrow,
            start_time=time(13, 0),
            end_time=time(14, 0),
            status='PENDING',
        )
        approved = Booking.objects.create(
            resource=self.room2,
            requested_by=self.student1,
            subject='Already Approved',
            purpose='Test',
            date=self.tomorrow,
            start_time=time(15, 0),
            end_time=time(16, 0),
            status='APPROVED',
        )

        # Other student gets 404
        self.client.force_authenticate(user=self.student2)
        not_owner = self.client.patch(reverse('booking-cancel', kwargs={'pk': pending.id}))
        self.assertEqual(not_owner.status_code, status.HTTP_404_NOT_FOUND)

        # Owner cancels pending -> 200
        self.client.force_authenticate(user=self.student1)
        cancel_ok = self.client.patch(reverse('booking-cancel', kwargs={'pk': pending.id}))
        self.assertEqual(cancel_ok.status_code, status.HTTP_200_OK)
        pending.refresh_from_db()
        self.assertEqual(pending.status, 'CANCELLED')

        # Owner cannot cancel approved -> 400
        cancel_bad = self.client.patch(reverse('booking-cancel', kwargs={'pk': approved.id}))
        self.assertEqual(cancel_bad.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_timetable_group_crud_and_dashboard(self):
        self.client.force_authenticate(user=self.student1)
        self.assertEqual(
            self.client.post(reverse('admin-timetable-list-create'), {}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(reverse('admin-student-group-list-create'), {}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.admin)

        # Overlapping timetable entry blocked
        clash_tt = self.client.post(
            reverse('admin-timetable-list-create'),
            {
                'resource': self.room1.id,
                'faculty': self.faculty.id,
                'student_group': self.group.id,
                'subject': 'Clashing Class',
                'class_type': 'MAKEUP',
                'date': str(self.tomorrow),
                'start_time': '09:30',
                'end_time': '10:30',
            },
            format='json',
        )
        self.assertEqual(clash_tt.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid timetable entry created and soft-deactivated
        ok_tt = self.client.post(
            reverse('admin-timetable-list-create'),
            {
                'resource': self.room2.id,
                'faculty': self.faculty.id,
                'student_group': self.group.id,
                'subject': 'Algorithms',
                'class_type': 'REGULAR',
                'date': str(self.tomorrow),
                'start_time': '11:00',
                'end_time': '12:00',
            },
            format='json',
        )
        self.assertEqual(ok_tt.status_code, status.HTTP_201_CREATED)
        tt_id = ok_tt.data['id']
        del_tt = self.client.delete(reverse('admin-timetable-detail', kwargs={'pk': tt_id}))
        self.assertEqual(del_tt.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(TimetableEntry.objects.get(pk=tt_id).is_active)

        # Admin student group create + soft deactivate + reactivate
        grp_res = self.client.post(
            reverse('admin-student-group-list-create'),
            {
                'name': 'B.Tech CSE B',
                'code': 'CSE-B',
                'department': 'CSE',
                'year': 3,
                'section': 'B',
                'strength': 50,
            },
            format='json',
        )
        self.assertEqual(grp_res.status_code, status.HTTP_201_CREATED)
        gid = grp_res.data['id']
        self.client.delete(reverse('admin-student-group-detail', kwargs={'pk': gid}))
        self.assertFalse(StudentGroup.objects.get(pk=gid).is_active)
        self.client.patch(
            reverse('admin-student-group-detail', kwargs={'pk': gid}),
            {'is_active': True},
            format='json',
        )
        self.assertTrue(StudentGroup.objects.get(pk=gid).is_active)

        # Dashboard counts + resource usage
        dash = self.client.get(reverse('admin-dashboard'))
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertIn('resource_usage', dash.data)
        self.assertEqual(dash.data['active_resources'], 2)
        self.assertEqual(dash.data['total_resources'], 3)
