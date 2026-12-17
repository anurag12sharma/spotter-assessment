from django.urls import path

from trips.views import AutosuggestView, GeocodeResolveView, HealthView, PlanTripView

urlpatterns = [
    path("health", HealthView.as_view(), name="health"),
    path("geocode/autosuggest", AutosuggestView.as_view(), name="autosuggest"),
    path("geocode/resolve", GeocodeResolveView.as_view(), name="geocode-resolve"),
    path("trips/plan", PlanTripView.as_view(), name="plan-trip"),
]