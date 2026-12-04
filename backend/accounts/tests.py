from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AccountsAPITests(APITestCase):

    def setUp(self):
        self.student = User.objects.create_user(
            username='student_test',
            password='StrongPass123!',
            role='STUDENT',
            first_name='Aarav',
            last_name='Mehta',
            department='CSE',
        )
        self.faculty = User.objects.create_user(
            username='faculty_test',
            password='StrongPass123!',
            role='FACULTY',
            first_name='Dr. Ananya',
            last_name='Sharma',
            department='CSE',
        )
        self.inactive_faculty = User.objects.create_user(
            username='inactive_faculty',
            password='StrongPass123!',
            role='FACULTY',
            is_active=False,
        )
        self.admin = User.objects.create_superuser(
            username='admin_test',
            email='admin@example.com',
            password='StrongPass123!',
        )

    def test_superuser_defaults_to_admin_role(self):
        self.assertEqual(self.admin.role, 'ADMIN')
        self.assertTrue(self.admin.is_staff)
        self.assertTrue(self.admin.is_superuser)

    def test_register_student_and_block_admin_registration(self):
        res = self.client.post(
            reverse('register'),
            {
                'username': 'new_student',
                'email': 'new@example.com',
                'first_name': 'Neha',
                'last_name': 'Kaur',
                'password': 'ValidPassword99!',
                'role': 'STUDENT',
                'department': 'ECE',
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username='new_student')
        self.assertEqual(user.role, 'STUDENT')
        self.assertTrue(user.check_password('ValidPassword99!'))

        bad = self.client.post(
            reverse('register'),
            {
                'username': 'bad_admin',
                'password': 'ValidPassword99!',
                'role': 'ADMIN',
            },
            format='json',
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_returns_token_and_role_flags_and_logout_invalidates_token(self):
        bad = self.client.post(
            reverse('login'),
            {'username': 'student_test', 'password': 'wrong'},
            format='json',
        )
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.post(
            reverse('login'),
            {'username': 'admin_test', 'password': 'StrongPass123!'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        token = res.data['token']
        self.assertEqual(res.data['user']['role'], 'ADMIN')
        self.assertTrue(res.data['user']['is_staff'])

        self.client.credentials(HTTP_AUTHORIZATION=f'Token {token}')
        profile_res = self.client.get(reverse('profile'))
        self.assertEqual(profile_res.status_code, status.HTTP_200_OK)

        logout_res = self.client.post(reverse('logout'))
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        # Token was deleted on server, so reusing it must fail with 401
        after_logout = self.client.get(reverse('profile'))
        self.assertEqual(after_logout.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_update_cannot_escalate_role(self):
        self.client.force_authenticate(user=self.student)
        res = self.client.patch(
            reverse('profile'),
            {'first_name': 'Updated', 'department': 'IT', 'role': 'ADMIN'},
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.student.refresh_from_db()
        self.assertEqual(self.student.first_name, 'Updated')
        self.assertEqual(self.student.department, 'IT')
        self.assertEqual(self.student.role, 'STUDENT')

    def test_faculty_list_and_admin_users_permissions(self):
        self.client.force_authenticate(user=self.student)
        fac_res = self.client.get(reverse('faculty-list'))
        self.assertEqual(fac_res.status_code, status.HTTP_200_OK)
        usernames = [u['username'] for u in fac_res.data]
        self.assertEqual(usernames, ['faculty_test'])

        users_forbidden = self.client.get(reverse('admin-user-list'))
        self.assertEqual(users_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.admin)
        users_ok = self.client.get(reverse('admin-user-list'))
        self.assertEqual(users_ok.status_code, status.HTTP_200_OK)
        self.assertEqual(len(users_ok.data), 4)
