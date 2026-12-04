from datetime import time, timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from bookings.models import Booking, StudentGroup, TimetableEntry
from resources.models import Resource

User = get_user_model()


class Command(BaseCommand):
    help = 'Create repeatable sample data without deleting existing database records.'

    def handle(self, *args, **options):
        today = timezone.localdate()
        day_1 = today + timedelta(days=1)
        day_2 = today + timedelta(days=2)
        day_3 = today + timedelta(days=3)

        # 1. Sample users (never overwrite existing passwords or delete users)
        users_spec = [
            {
                'username': 'admin_demo',
                'email': 'admin.campus@example.com',
                'first_name': 'Campus',
                'last_name': 'Administrator',
                'role': 'ADMIN',
                'department': 'Administration',
                'is_staff': True,
                'is_superuser': True,
            },
            {
                'username': 'faculty_sharma',
                'email': 'sharma.cse@example.com',
                'first_name': 'Dr. Ananya',
                'last_name': 'Sharma',
                'role': 'FACULTY',
                'department': 'Computer Science',
            },
            {
                'username': 'faculty_verma',
                'email': 'verma.ece@example.com',
                'first_name': 'Prof. Rajesh',
                'last_name': 'Verma',
                'role': 'FACULTY',
                'department': 'Electronics & Communication',
            },
            {
                'username': 'student_demo',
                'email': 'aarav.student@example.com',
                'first_name': 'Aarav',
                'last_name': 'Mehta',
                'role': 'STUDENT',
                'department': 'Computer Science',
            },
        ]

        users = {}
        for spec in users_spec:
            username = spec['username']
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    'email': spec['email'],
                    'first_name': spec['first_name'],
                    'last_name': spec['last_name'],
                    'role': spec['role'],
                    'department': spec['department'],
                    'is_staff': spec.get('is_staff', False),
                    'is_superuser': spec.get('is_superuser', False),
                },
            )
            if created:
                user.set_password('Campus@123')
                user.save()
            users[username] = user

        # Use existing Ritika superuser as reviewer when available
        reviewer = User.objects.filter(username='Ritika').first() or users['admin_demo']

        # 2. Sample resources (preserve existing ones like Room 25-104 and Testing Lab)
        resources_spec = [
            ('Room 25-104', 'CLASSROOM', 'Block 25, 1st Floor', 60, 'Smart classroom with overhead projector and whiteboard.'),
            ('AI & ML Lab 34-201', 'LAB', 'Block 34, 2nd Floor', 45, '45 GPU workstations with Python, TensorFlow, and high-speed LAN.'),
            ('CSE Seminar Hall A', 'SEMINAR_HALL', 'Block 28, Ground Floor', 180, 'Auditorium-style hall with dual projectors and PA system.'),
            ('Faculty Conference Room', 'CONFERENCE_ROOM', 'Admin Block, 3rd Floor', 24, 'Boardroom with video conferencing and interactive display.'),
            ('Portable 4K Projector Kit', 'EQUIPMENT', 'Central Media Store, Block 12', 1, 'Epson 4K projector with HDMI cables and wireless presenter.'),
        ]

        resources = {}
        for name, rtype, location, capacity, desc in resources_spec:
            resource, _ = Resource.objects.get_or_create(
                name=name,
                defaults={
                    'resource_type': rtype,
                    'location': location,
                    'capacity': capacity,
                    'description': desc,
                    'is_active': True,
                },
            )
            resources[name] = resource

        # 3. Sample student groups
        groups_spec = [
            ('CSE-2027-A', 'B.Tech CSE Sem 6 - A', 'Computer Science', 3, 'A', 60),
            ('CSE-2027-B', 'B.Tech CSE Sem 6 - B', 'Computer Science', 3, 'B', 55),
            ('ECE-2027-A', 'B.Tech ECE Sem 6 - A', 'Electronics & Communication', 3, 'A', 50),
        ]

        groups = {}
        for code, name, dept, year, section, strength in groups_spec:
            group, _ = StudentGroup.objects.get_or_create(
                code=code,
                defaults={
                    'name': name,
                    'department': dept,
                    'year': year,
                    'section': section,
                    'strength': strength,
                    'is_active': True,
                },
            )
            groups[code] = group

        # 4. Sample upcoming timetable entries
        timetable_spec = [
            (
                'Web Development Using Django',
                resources['AI & ML Lab 34-201'],
                users['faculty_sharma'],
                groups['CSE-2027-A'],
                'REGULAR',
                day_1,
                time(9, 0),
                time(10, 0),
            ),
            (
                'Database Management Systems',
                resources['Room 25-104'],
                users['faculty_sharma'],
                groups['CSE-2027-B'],
                'REGULAR',
                day_1,
                time(11, 0),
                time(12, 0),
            ),
            (
                'Embedded Systems Lab',
                resources['AI & ML Lab 34-201'],
                users['faculty_verma'],
                groups['ECE-2027-A'],
                'MAKEUP',
                day_2,
                time(10, 0),
                time(11, 0),
            ),
        ]

        for subject, resource, faculty, group, ctype, d, st, et in timetable_spec:
            TimetableEntry.objects.get_or_create(
                resource=resource,
                faculty=faculty,
                student_group=group,
                date=d,
                start_time=st,
                end_time=et,
                defaults={
                    'subject': subject,
                    'class_type': ctype,
                    'is_active': True,
                },
            )

        # 5. Sample bookings across PENDING, APPROVED, and REJECTED
        bookings_spec = [
            {
                'subject': 'Django Project Review Workshop',
                'resource': resources['CSE Seminar Hall A'],
                'requested_by': users['student_demo'],
                'faculty': users['faculty_sharma'],
                'student_group': groups['CSE-2027-A'],
                'purpose': 'CA-3 project presentation and live demo rehearsal.',
                'date': day_1,
                'start_time': time(14, 0),
                'end_time': time(16, 0),
                'status': 'PENDING',
            },
            {
                'subject': 'Cloud & DevOps Guest Talk',
                'resource': resources['CSE Seminar Hall A'],
                'requested_by': users['faculty_sharma'],
                'faculty': users['faculty_sharma'],
                'student_group': groups['CSE-2027-B'],
                'purpose': 'Department technical session for 3rd-year students.',
                'date': day_2,
                'start_time': time(14, 0),
                'end_time': time(15, 30),
                'status': 'APPROVED',
                'reviewed_by': reviewer,
                'reviewed_at': timezone.now(),
            },
            {
                'subject': 'Robotics Club Meet',
                'resource': resources['Faculty Conference Room'],
                'requested_by': users['student_demo'],
                'faculty': users['faculty_verma'],
                'student_group': None,
                'purpose': 'Weekly student club planning meeting.',
                'date': day_3,
                'start_time': time(15, 0),
                'end_time': time(16, 0),
                'status': 'PENDING',
            },
            {
                'subject': 'Informal Gaming Event',
                'resource': resources['AI & ML Lab 34-201'],
                'requested_by': users['student_demo'],
                'faculty': None,
                'student_group': None,
                'purpose': 'After-hours LAN meetup.',
                'date': day_3,
                'start_time': time(16, 0),
                'end_time': time(18, 0),
                'status': 'REJECTED',
                'reviewed_by': reviewer,
                'reviewed_at': timezone.now(),
                'rejection_reason': 'AI & ML Lab is reserved for academic coursework and research only.',
            },
        ]

        for spec in bookings_spec:
            Booking.objects.get_or_create(
                resource=spec['resource'],
                requested_by=spec['requested_by'],
                subject=spec['subject'],
                date=spec['date'],
                start_time=spec['start_time'],
                end_time=spec['end_time'],
                defaults={
                    'faculty': spec['faculty'],
                    'student_group': spec['student_group'],
                    'purpose': spec['purpose'],
                    'status': spec['status'],
                    'reviewed_by': spec.get('reviewed_by'),
                    'reviewed_at': spec.get('reviewed_at'),
                    'rejection_reason': spec.get('rejection_reason', ''),
                },
            )

        self.stdout.write(self.style.SUCCESS('Sample data seeded successfully (existing records preserved).'))
