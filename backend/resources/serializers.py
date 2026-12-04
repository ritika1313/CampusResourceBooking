from rest_framework import serializers
from .models import Resource


class ResourceSerializer(serializers.ModelSerializer):

    class Meta:
        model = Resource
        fields = [
            'id',
            'name',
            'resource_type',
            'location',
            'capacity',
            'description',
            'is_active',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Resource name cannot be empty.')
        return cleaned

    def validate_location(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError('Location cannot be empty.')
        return cleaned
