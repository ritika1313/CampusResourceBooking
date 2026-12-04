from django.urls import path

from .views import (
    AdminDashboardView,
    AdminStudentGroupDetailView,
    AdminStudentGroupListCreateView,
    AdminTimetableDetailView,
    AdminTimetableListCreateView,
    BookingCancelView,
    BookingListCreateView,
    BookingReviewView,
    ResourceAvailabilityView,
    ResourceScheduleView,
    StudentGroupListView,
    TimetableListView,
)

urlpatterns = [
    path('bookings/', BookingListCreateView.as_view(), name='booking-list-create'),
    path('bookings/<int:pk>/review/', BookingReviewView.as_view(), name='booking-review'),
    path('bookings/<int:pk>/cancel/', BookingCancelView.as_view(), name='booking-cancel'),
    path('student-groups/', StudentGroupListView.as_view(), name='student-group-list'),
    path('admin/student-groups/', AdminStudentGroupListCreateView.as_view(), name='admin-student-group-list-create'),
    path('admin/student-groups/<int:pk>/', AdminStudentGroupDetailView.as_view(), name='admin-student-group-detail'),
    path('timetable/', TimetableListView.as_view(), name='timetable-list'),
    path('admin/timetable/', AdminTimetableListCreateView.as_view(), name='admin-timetable-list-create'),
    path('admin/timetable/<int:pk>/', AdminTimetableDetailView.as_view(), name='admin-timetable-detail'),
    path('availability/', ResourceAvailabilityView.as_view(), name='availability'),
    path('resources/availability/', ResourceAvailabilityView.as_view(), name='resource-availability'),
    path('resources/schedule/', ResourceScheduleView.as_view(), name='resource-schedule'),
    path('admin/dashboard/', AdminDashboardView.as_view(), name='admin-dashboard'),
]
