from django.urls import path
from .views import diary_preview, health

urlpatterns = [
    path("api/health/", health),
    path("api/diary/preview/", diary_preview),
    # path("api/retrieval/status/", retrieval_status),
    # path("api/ownership/challenges/", ownership_challenge),
    # path("api/ownership/verify/", ownership_verify),
]
