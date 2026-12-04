from django.urls import path

from .views import (
    AdminUserListView,
    FacultyListView,
    LoginView,
    LogoutView,
    ProfileView,
    RegisterView,
)

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/profile/', ProfileView.as_view(), name='profile'),
    path('faculty/', FacultyListView.as_view(), name='faculty-list'),
    path('admin/users/', AdminUserListView.as_view(), name='admin-user-list'),
]
