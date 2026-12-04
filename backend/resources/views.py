from django.db.models import Q
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from accounts.permissions import IsAdminUser
from .models import Resource
from .serializers import ResourceSerializer


# All authenticated users can view active resources
class ResourceListView(generics.ListAPIView):

    serializer_class = ResourceSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Resource.objects.filter(is_active=True)

        resource_type = self.request.query_params.get('resource_type')
        search = self.request.query_params.get('search')
        min_capacity = self.request.query_params.get('min_capacity')

        if resource_type:
            queryset = queryset.filter(resource_type=resource_type)
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search) | Q(location__icontains=search)
            )
        if min_capacity and min_capacity.isdigit():
            queryset = queryset.filter(capacity__gte=int(min_capacity))

        return queryset.order_by('resource_type', 'name')


# Only Admin can create and view all resources (active + inactive)
class ResourceListCreateView(generics.ListCreateAPIView):

    queryset = Resource.objects.all().order_by('-is_active', 'resource_type', 'name')
    serializer_class = ResourceSerializer
    permission_classes = [IsAdminUser]


# Only Admin can view, update, reactivate or soft-deactivate a resource
class ResourceDetailView(generics.RetrieveUpdateDestroyAPIView):

    queryset = Resource.objects.all()
    serializer_class = ResourceSerializer
    permission_classes = [IsAdminUser]

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=['is_active'])
