from rest_framework import serializers


class PlaceInputSerializer(serializers.Serializer):
    label = serializers.CharField(required=False, allow_blank=True)
    lat = serializers.FloatField(required=False)
    lng = serializers.FloatField(required=False)
    query = serializers.CharField(required=False, allow_blank=True)


class PlanTripSerializer(serializers.Serializer):
    origin = PlaceInputSerializer()
    destination = PlaceInputSerializer()
    departure_at = serializers.DateTimeField()
    load_weight_lb = serializers.FloatField(min_value=0, max_value=80000)
    checkpoint_interval_mi = serializers.ChoiceField(choices=[10, 25, 50])
    include_heatmap = serializers.BooleanField(required=False, default=True)