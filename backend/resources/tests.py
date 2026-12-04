from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Resource

User = get_user_model()


class ResourcesAPITests(APITestCase):

    def setUp(self):
        self.student = User.objects.create_user(
            username='student_r',
            password='StrongPass123!',
            role='STUDENT',
        )
        self.admin = User.objects.create_user(
            username='admin_r',
            password='StrongPass123!',
            role='ADMIN',
        )
        self.room = Resource.objects.create(
            name='Room 101',
            resource_type='CLASSROOM',
            location='Block A',
            capacity=60,
            is_active=True,
        )
        self.lab = Resource.objects.create(
            name='AI Lab',
            resource_type='LAB',
            location='Block B',
            capacity=35,
            is_active=True,
        )
        self.inactive = Resource.objects.create(
            name='Old Hall',
            resource_type='SEMINAR_HALL',
            location='Block C',
            capacity=120,
            is_active=False,
        )

    def test_active_resource_list_and_query_filters(self):
        self.client.force_authenticate(user=self.student)
        res = self.client.get(reverse('resource-list'))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        names = [r['name'] for r in res.data]
        self.assertEqual(set(names), {'Room 101', 'AI Lab'})

        filtered = self.client.get(reverse('resource-list'), {'resource_type': 'LAB', 'min_capacity': '30'})
        self.assertEqual(filtered.status_code, status.HTTP_200_OK)
        self.assertEqual(len(filtered.data), 1)
        self.assertEqual(filtered.data[0]['name'], 'AI Lab')

    def test_non_admin_blocked_from_admin_resource_endpoints(self):
        self.client.force_authenticate(user=self.student)
        res = self.client.post(
            reverse('admin-resource-list-create'),
            {
                'name': 'New Room',
                'resource_type': 'CLASSROOM',
                'location': 'Block D',
                'capacity': 40,
            },
            format='json',
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_admin_create_update_deactivate_and_reactivate_resource(self):
        self.client.force_authenticate(user=self.admin)

        create_res = self.client.post(
            reverse('admin-resource-list-create'),
            {
                'name': 'Seminar Hall 2',
                'resource_type': 'SEMINAR_HALL',
                'location': 'Block E',
                'capacity': 150,
            },
            format='json',
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        rid = create_res.data['id']

        deactivate_res = self.client.delete(reverse('admin-resource-detail', kwargs={'pk': rid}))
        self.assertEqual(deactivate_res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Resource.objects.get(pk=rid).is_active)

        reactivate_res = self.client.patch(
            reverse('admin-resource-detail', kwargs={'pk': rid}),
            {'is_active': True, 'capacity': 160},
            format='json',
        )
        self.assertEqual(reactivate_res.status_code, status.HTTP_200_OK)
        refreshed = Resource.objects.get(pk=rid)
        self.assertTrue(refreshed.is_active)
        self.assertEqual(refreshed.capacity, 160)
