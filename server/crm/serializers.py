from rest_framework import serializers
from .models import Company, Contact, ContactEmail, ContactPhone

class ContactEmailSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactEmail
        fields = ['email', 'is_primary']
        extra_kwargs = {'is_primary': {'write_only': True}}

class ContactPhoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactPhone
        fields = ['phone', 'is_primary']
        extra_kwargs = {'is_primary': {'write_only': True}}

class CompanySerializer(serializers.ModelSerializer):
    primary_contact_name = serializers.SerializerMethodField()  # Read-only nested

    class Meta:
        model = Company
        fields = ['id', 'name', 'industry', 'address', 'state', 'gst_number', 'primary_contact', 'primary_contact_name', 'created_at', 'updated_at']
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_primary_contact_name(self, obj):
        return obj.primary_contact.get_full_name() if obj.primary_contact else None

    def validate_gst_number(self, value):
        if value and Company.objects.filter(gst_number=value).exclude(id=self.instance.id if self.instance else None).exists():
            raise serializers.ValidationError("GST Number already exists.")
        return value

class ContactSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source='company.name', read_only=True)
    company_id = serializers.UUIDField(write_only=True)  # <-- FIXED: No source; raw UUID
    full_name = serializers.SerializerMethodField()
    
    # Legacy single fields (writable; map to nested in validate)
    email = serializers.EmailField(required=False, write_only=True, allow_blank=True)
    phone = serializers.CharField(max_length=20, required=False, write_only=True, allow_blank=True)
    
    # Nested multis
    emails = ContactEmailSerializer(many=True, required=False)
    phones = ContactPhoneSerializer(many=True, required=False)

    class Meta:
        model = Contact
        fields = [
            'id', 'title', 'first_name', 'last_name', 'full_name', 'company_id', 'company_name',
            'email', 'phone',  # Legacy singles (write_only)
            'emails', 'phones', 'description',
            'mailing_street', 'mailing_city', 'mailing_state', 'mailing_country', 'mailing_zip',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'company_name', 'full_name']

    def get_full_name(self, obj):
        return f"{obj.get_title_display()} {obj.first_name} {obj.last_name}".strip()

    def validate(self, data):
        # Legacy mapping: Convert single to nested primary
        single_email = data.pop('email', None)
        single_phone = data.pop('phone', None)
        if single_email:
            data.setdefault('emails', []).insert(0, {'email': single_email, 'is_primary': True})
        if single_phone:
            data.setdefault('phones', []).insert(0, {'phone': single_phone, 'is_primary': True})

        company_id = data.get('company_id')  # Raw key now persists
        if company_id and not Company.objects.filter(id=company_id).exists():
            raise serializers.ValidationError("Company does not exist.")

        emails = data.get('emails', [])
        phones = data.get('phones', [])
        if not emails and not phones:
            raise serializers.ValidationError("At least one email or phone is required.")

        # Ensure only one primary per type
        primary_emails = sum(1 for e in emails if e.get('is_primary'))
        primary_phones = sum(1 for p in phones if p.get('is_primary'))
        if primary_emails > 1:
            raise serializers.ValidationError("Only one primary email allowed.")
        if primary_phones > 1:
            raise serializers.ValidationError("Only one primary phone allowed.")

        return data

    def create(self, validated_data):
        emails_data = validated_data.pop('emails', [])
        phones_data = validated_data.pop('phones', [])
        company_id = validated_data.pop('company_id', None)  # <-- FIXED: Safe pop (handles None)
        if not company_id:
            raise serializers.ValidationError("Company ID is required.")
        validated_data['company'] = Company.objects.get(id=company_id)
        contact = Contact.objects.create(**validated_data)

        # Bulk create
        if emails_data:
            for email_data in emails_data:
                ContactEmail.objects.create(contact=contact, **email_data)
        if phones_data:
            for phone_data in phones_data:
                ContactPhone.objects.create(contact=contact, **phone_data)
        return contact

    def to_representation(self, instance):
        data = super().to_representation(instance)
        # Always include nested for GET (even if legacy used)
        data['emails'] = ContactEmailSerializer(instance.emails.all(), many=True).data
        data['phones'] = ContactPhoneSerializer(instance.phones.all(), many=True).data
        # Hide legacy fields in output
        data.pop('email', None)
        data.pop('phone', None)
        return data