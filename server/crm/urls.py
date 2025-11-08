from django.urls import path
from .views import (
    CompanyListCreateView, CompanyRetrieveView,
    ContactListCreateView, ContactRetrieveView
    # Add more: e.g., from .views import DealListCreateView
)

app_name = 'crm'  # Namespace for reverse('crm:company-list')

urlpatterns = [
    # Companies: List/Create & Retrieve
    path('companies/', CompanyListCreateView.as_view(), name='company-list-create'),
    path('companies/<uuid:id>/', CompanyRetrieveView.as_view(), name='company-retrieve'),
    
    # Contacts (Customers): List/Create & Retrieve
    path('contacts/', ContactListCreateView.as_view(), name='contact-list-create'),
    path('contacts/<uuid:id>/', ContactRetrieveView.as_view(), name='contact-retrieve'),
    
]