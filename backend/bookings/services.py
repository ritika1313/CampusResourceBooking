from django.db.models import Q
from django.utils import timezone

from .models import Booking, TimetableEntry


def has_started(date, start_time):
    """True if this date and start time are already in the past (India time)."""
    now = timezone.localtime()
    return date < now.date() or (date == now.date() and start_time <= now.time())


def _clock(value):
    return value.strftime('%I:%M %p').lstrip('0')


def _describe(item):
    """Short text for whatever is in the way, e.g. a makeup class "DBMS" (4:00 PM - 5:00 PM)."""
    if isinstance(item, Booking):
        kind = 'an approved booking'
    elif item.class_type == 'MAKEUP':
        kind = 'a makeup class'
    else:
        kind = 'a regular class'
    return f'{kind} "{item.subject}" ({_clock(item.start_time)} - {_clock(item.end_time)})'


def check_booking_conflicts(
    *,
    resource,
    date,
    start_time,
    end_time,
    faculty=None,
    student_group=None,
    exclude_booking_id=None,
    exclude_timetable_id=None,
):
    """
    Return a list of messages explaining why this slot is not free.
    An empty list means there is no conflict.

    Two things occupy a slot: APPROVED bookings and ACTIVE timetable entries
    (regular and makeup classes are treated the same). Each of them can clash
    with the new slot on the room, the faculty member or the student group.
    """
    overlaps = Q(date=date, start_time__lt=end_time, end_time__gt=start_time)

    bookings = Booking.objects.filter(overlaps, status='APPROVED')
    classes = TimetableEntry.objects.filter(overlaps, is_active=True)

    if exclude_booking_id is not None:
        bookings = bookings.exclude(id=exclude_booking_id)
    if exclude_timetable_id is not None:
        classes = classes.exclude(id=exclude_timetable_id)

    conflicts = []

    for item in list(bookings) + list(classes):
        if resource and item.resource_id == resource.id:
            conflicts.append(f'Room is already occupied by {_describe(item)}.')

        if faculty and item.faculty_id == faculty.id:
            conflicts.append(f'Faculty already has {_describe(item)} at this time.')

        if student_group and item.student_group_id == student_group.id:
            conflicts.append(f'Student group already has {_describe(item)} at this time.')

    return conflicts
