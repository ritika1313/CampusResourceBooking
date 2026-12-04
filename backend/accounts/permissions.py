from rest_framework.permissions import IsAuthenticated


class IsAdminUser(IsAuthenticated):
    """
    Allow access only to staff users or users with the ADMIN role.
    """

    def has_permission(self, request, view):
        return (
            super().has_permission(request, view)
            and (
                request.user.is_staff
                or request.user.role == 'ADMIN'
            )
        )
