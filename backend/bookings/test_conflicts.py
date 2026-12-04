"""
Tests for booking / timetable conflict detection and admin-only access.

The clock is fixed to 4 Dec 2026, 5:30 PM (India time) so that these tests
give the same result no matter when they are run.
"""
from datetime import date, datetime, time
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from resources.models import Resource
from .models import Booking, StudentGroup, TimetableEntry

User = get_user_model()

TODAY = date(2026, 12, 4)
TOMORROW = date(2026, 12, 5)
FIXED_NOW = datetime(2026, 12, 4, 17, 30, tzinfo=ZoneInfo('Asia/Kolkata'))


class ConflictTestBase(APITestCase):

    def setUp(self):
        patcher = patch('django.utils.timezone.now', return_value=FIXED_NOW)
        patcher.start()
        self.addCleanup(patcher.stop)

        make = User.objects.create_user
        self.student = make(username='stu', password='StrongPass123!', role='STUDENT')
        self.faculty1 = make(username='fac1', password='StrongPass123!', role='FACULTY')
        self.faculty2 = make(username='fac2', password='StrongPass123!', role='FACULTY')
        self.admin = make(username='adm', password='StrongPass123!', role='ADMIN')

        self.room_a = Resource.objects.create(
            name='Room A', resource_type='CLASSROOM', location='Block 1', capacity=60)
        self.room_b = Resource.objects.create(
            name='Room B', resource_type='LAB', location='Block 2', capacity=40)

        self.group1 = StudentGroup.objects.create(
            name='CSE A', code='CSE-A', department='CSE', year=4)
        self.group2 = StudentGroup.objects.create(
            name='CSE B', code='CSE-B', department='CSE', year=4)

    def makeup_class(self, day=TOMORROW, start=time(16, 0), end=time(17, 0), **kwargs):
        data = dict(
            resource=self.room_a, faculty=self.faculty1, student_group=self.group1,
            subject='Embedded Systems Lab', class_type='MAKEUP',
            date=day, start_time=start, end_time=end,
        )
        data.update(kwargs)
        return TimetableEntry.objects.create(**data)

    def pending_booking(self, **kwargs):
        data = dict(
            resource=self.room_a, requested_by=self.student, subject='Extra session',
            purpose='Practice', date=TOMORROW, start_time=time(16, 0), end_time=time(17, 0),
        )
        data.update(kwargs)
        return Booking.objects.create(**data)

    def check(self, start, end, resource=None, day=TOMORROW, faculty=None, group=None):
        params = {
            'resource': (resource or self.room_a).id,
            'date': str(day),
            'start_time': start,
            'end_time': end,
        }
        if faculty:
            params['faculty'] = faculty.id
        if group:
            params['student_group'] = group.id
        return self.client.get(reverse('availability'), params)

    def review(self, booking, action, reason=''):
        return self.client.patch(
            reverse('booking-review', kwargs={'pk': booking.id}),
            {'action': action, 'rejection_reason': reason},
            format='json',
        )


class MakeupClassConflictTests(ConflictTestBase):

    def test_makeup_class_blocks_room_for_overlapping_slots_only(self):
        self.makeup_class()
        self.client.force_authenticate(user=self.student)

        exact = self.check('16:00', '17:00')
        self.assertEqual(exact.status_code, status.HTTP_200_OK)
        self.assertFalse(exact.data['available'])
        self.assertIn('makeup class', exact.data['conflicts'][0])
        self.assertIn('Embedded Systems Lab', exact.data['conflicts'][0])
        # The makeup class is also listed in the day schedule
        self.assertEqual(exact.data['schedule'][0]['source'], 'timetable')

        self.assertFalse(self.check('16:30', '17:30').data['available'])
        self.assertFalse(self.check('15:30', '16:15').data['available'])

        # Back-to-back slots do not overlap
        self.assertTrue(self.check('15:00', '16:00').data['available'])
        self.assertTrue(self.check('17:00', '18:00').data['available'])

    def test_makeup_class_blocks_same_faculty_and_same_group_in_another_room(self):
        self.makeup_class()
        self.client.force_authenticate(user=self.student)

        by_faculty = self.check('16:00', '17:00', resource=self.room_b, faculty=self.faculty1)
        self.assertFalse(by_faculty.data['available'])
        self.assertTrue(any('Faculty' in c for c in by_faculty.data['conflicts']))

        by_group = self.check('16:00', '17:00', resource=self.room_b, group=self.group1)
        self.assertFalse(by_group.data['available'])
        self.assertTrue(any('Student group' in c for c in by_group.data['conflicts']))

        free = self.check(
            '16:00', '17:00', resource=self.room_b,
            faculty=self.faculty2, group=self.group2)
        self.assertTrue(free.data['available'])

    def test_deactivated_makeup_class_no_longer_blocks(self):
        self.makeup_class(is_active=False)
        self.client.force_authenticate(user=self.student)
        self.assertTrue(self.check('16:00', '17:00').data['available'])

    def test_booking_request_is_rejected_when_makeup_class_occupies_slot(self):
        self.makeup_class()
        self.client.force_authenticate(user=self.student)
        response = self.client.post(
            reverse('booking-list-create'),
            {
                'resource': self.room_a.id, 'subject': 'Study group', 'purpose': 'Revision',
                'date': str(TOMORROW), 'start_time': '16:30', 'end_time': '17:30',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('booking_conflicts', response.data)

    def test_same_day_slot_that_already_started_is_unavailable_not_an_error(self):
        # It is 5:30 PM on 4 Dec; a makeup class ran 4 PM - 5 PM in Room A today.
        self.makeup_class(day=TODAY)
        self.client.force_authenticate(user=self.student)

        response = self.check('16:00', '17:00', day=TODAY)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data['available'])
        conflicts = ' '.join(response.data['conflicts'])
        self.assertIn('makeup class', conflicts)
        self.assertIn('already passed', conflicts)

        # A future slot today with no clash is still available
        self.assertTrue(self.check('18:00', '19:00', day=TODAY).data['available'])

        # A date in the past is still invalid input
        yesterday = self.check('10:00', '11:00', day=date(2026, 12, 3))
        self.assertEqual(yesterday.status_code, status.HTTP_400_BAD_REQUEST)


class TimetableCreationConflictTests(ConflictTestBase):

    def post_timetable(self, **overrides):
        body = {
            'resource': self.room_a.id, 'faculty': self.faculty1.id,
            'student_group': self.group1.id, 'subject': 'Makeup DBMS',
            'class_type': 'MAKEUP', 'date': str(TOMORROW),
            'start_time': '16:00', 'end_time': '17:00',
        }
        body.update(overrides)
        return self.client.post(reverse('admin-timetable-list-create'), body, format='json')

    def test_timetable_entry_cannot_overlap_approved_booking(self):
        self.pending_booking(status='APPROVED')
        self.client.force_authenticate(user=self.admin)
        response = self.post_timetable()
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(any('approved booking' in c for c in response.data['booking_conflicts']))

    def test_timetable_entry_cannot_overlap_another_class_for_same_faculty_or_group(self):
        self.makeup_class(resource=self.room_b)
        self.client.force_authenticate(user=self.admin)

        same_faculty = self.post_timetable(student_group=self.group2.id)
        self.assertEqual(same_faculty.status_code, status.HTTP_400_BAD_REQUEST)

        same_group = self.post_timetable(faculty=self.faculty2.id)
        self.assertEqual(same_group.status_code, status.HTTP_400_BAD_REQUEST)

        no_clash = self.post_timetable(faculty=self.faculty2.id, student_group=self.group2.id)
        self.assertEqual(no_clash.status_code, status.HTTP_201_CREATED)

    def test_pending_booking_does_not_block_a_timetable_entry(self):
        # Only approved bookings occupy a slot; the clash is caught on approval.
        self.pending_booking()
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.post_timetable().status_code, status.HTTP_201_CREATED)


class ApprovalRecheckTests(ConflictTestBase):

    def test_approval_is_blocked_by_makeup_class_added_after_the_request(self):
        booking = self.pending_booking()
        self.makeup_class()  # admin schedules the makeup class after the request
        self.client.force_authenticate(user=self.admin)

        response = self.review(booking, 'APPROVE')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(any('makeup class' in c for c in response.data['conflicts']))
        booking.refresh_from_db()
        self.assertEqual(booking.status, 'PENDING')

    def test_approval_rechecks_faculty_and_group_against_approved_bookings(self):
        Booking.objects.create(
            resource=self.room_a, requested_by=self.student, faculty=self.faculty1,
            student_group=self.group1, subject='Approved talk', purpose='Talk',
            date=TOMORROW, start_time=time(16, 0), end_time=time(17, 0), status='APPROVED')
        same_faculty = self.pending_booking(resource=self.room_b, faculty=self.faculty1)
        same_group = self.pending_booking(resource=self.room_b, student_group=self.group1)
        unrelated = self.pending_booking(
            resource=self.room_b, faculty=self.faculty2, student_group=self.group2)
        self.client.force_authenticate(user=self.admin)

        self.assertEqual(self.review(same_faculty, 'APPROVE').status_code, 400)
        self.assertEqual(self.review(same_group, 'APPROVE').status_code, 400)
        self.assertEqual(self.review(unrelated, 'APPROVE').status_code, 200)

    def test_booking_that_has_already_started_cannot_be_approved_but_can_be_rejected(self):
        booking = self.pending_booking(date=TODAY, start_time=time(16, 0), end_time=time(17, 0))
        self.client.force_authenticate(user=self.admin)

        approve = self.review(booking, 'APPROVE')
        self.assertEqual(approve.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('already started', approve.data['error'])

        reject = self.review(booking, 'REJECT', 'Request was not reviewed in time.')
        self.assertEqual(reject.status_code, status.HTTP_200_OK)

    def test_admin_can_revoke_an_approved_booking_with_a_reason(self):
        booking = self.pending_booking()
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.review(booking, 'APPROVE').status_code, 200)

        # A reason is required
        self.assertEqual(self.review(booking, 'REJECT', '  ').status_code, 400)

        revoked = self.review(booking, 'REJECT', 'Room needed for a makeup class.')
        self.assertEqual(revoked.status_code, status.HTTP_200_OK)
        self.assertEqual(revoked.data['booking']['status'], 'REJECTED')

        # The slot is free again, so the admin can now schedule the makeup class
        self.assertTrue(self.check('16:00', '17:00').data['available'])

        # Admin list shows requester name, status and the reason
        row = self.client.get(reverse('booking-list-create')).data[0]
        self.assertEqual(row['requested_by_name'], 'stu')
        self.assertEqual(row['rejection_reason'], 'Room needed for a makeup class.')

    def test_rejected_or_cancelled_bookings_cannot_be_reviewed_again(self):
        rejected = self.pending_booking(status='REJECTED', rejection_reason='No')
        cancelled = self.pending_booking(status='CANCELLED')
        self.client.force_authenticate(user=self.admin)
        for booking in (rejected, cancelled):
            self.assertEqual(self.review(booking, 'APPROVE').status_code, 400)
            self.assertEqual(self.review(booking, 'REJECT', 'x').status_code, 400)

    def test_approved_booking_cannot_be_approved_twice(self):
        booking = self.pending_booking()
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.review(booking, 'APPROVE').status_code, 200)
        self.assertEqual(self.review(booking, 'APPROVE').status_code, 400)


class AdminOnlyAccessTests(ConflictTestBase):

    ADMIN_URLS = [
        'admin-dashboard',
        'admin-resource-list-create',
        'admin-timetable-list-create',
        'admin-student-group-list-create',
        'admin-user-list',
    ]

    def test_admin_endpoints_reject_anonymous_student_and_faculty(self):
        booking = self.pending_booking()

        for name in self.ADMIN_URLS:
            self.assertEqual(self.client.get(reverse(name)).status_code, 401, name)

        for user in (self.student, self.faculty1):
            self.client.force_authenticate(user=user)
            for name in self.ADMIN_URLS:
                self.assertEqual(self.client.get(reverse(name)).status_code, 403, name)
            self.assertEqual(self.review(booking, 'APPROVE').status_code, 403)

    def test_admin_can_open_every_admin_endpoint(self):
        self.client.force_authenticate(user=self.admin)
        for name in self.ADMIN_URLS:
            self.assertEqual(self.client.get(reverse(name)).status_code, 200, name)
