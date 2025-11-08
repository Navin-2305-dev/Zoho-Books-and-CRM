from django.db import models
from django.contrib.auth.models import User  # Optional: created_by
import uuid

TITLE_CHOICES = [
    ('mr', 'Mr'),
    ('ms', 'Ms'),
    ('mrs', 'Mrs'),
]

class Company(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, unique=True)
    industry = models.CharField(max_length=100, blank=True, null=True)  # e.g., 'IT', 'Retail'
    address = models.TextField(blank=True, null=True)
    state = models.CharField(max_length=100, blank=True, null=True)
    gst_number = models.CharField(max_length=15, unique=True, blank=True, null=True)  # Indian GST format
    primary_contact = models.ForeignKey('Contact', on_delete=models.SET_NULL, null=True, blank=True, related_name='primary_for_companies')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # Optional: created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)

    class Meta:
        ordering = ['name']
        db_table = 'companies'
        indexes = [models.Index(fields=['gst_number'])]  

    def __str__(self):
        return self.name

class Contact(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=10, choices=TITLE_CHOICES, blank=True, null=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='contacts')
    description = models.TextField(blank=True, null=True)
    # Address fields
    mailing_street = models.CharField(max_length=255, blank=True, null=True)
    mailing_city = models.CharField(max_length=100, blank=True, null=True)
    mailing_state = models.CharField(max_length=100, blank=True, null=True)
    mailing_country = models.CharField(max_length=100, blank=True, null=True)
    mailing_zip = models.CharField(max_length=20, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # Optional: created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)

    class Meta:
        ordering = ['last_name', 'first_name']
        db_table = 'contacts'

    def __str__(self):
        return f"{self.get_title_display()} {self.first_name} {self.last_name}"

class ContactEmail(models.Model):
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name='emails')
    email = models.EmailField(unique=False) 
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'contact_emails'
        ordering = ['-is_primary', 'created_at']
        constraints = [models.UniqueConstraint(fields=['contact', 'email'], name='unique_contact_email')]

class ContactPhone(models.Model):
    contact = models.ForeignKey(Contact, on_delete=models.CASCADE, related_name='phones')
    phone = models.CharField(max_length=20)  
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'contact_phones'
        ordering = ['-is_primary', 'created_at']
        constraints = [models.UniqueConstraint(fields=['contact', 'phone'], name='unique_contact_phone')]