from django.urls import path

from trips.views import AutosuggestView, HealthView, PlanTripView

urlpatterns = [
    path("health", HealthView.as_view(), name="health"),
    path("geocode/autosuggest", AutosuggestView.as_view(), name="autosuggest"),
    path("trips/plan", PlanTripView.as_view(), name="plan-trip"),
]