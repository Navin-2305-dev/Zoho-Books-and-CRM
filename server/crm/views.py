from rest_framework import status
from rest_framework.generics import ListCreateAPIView, RetrieveAPIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from .models import Company, Contact
from .serializers import CompanySerializer, ContactSerializer

class CompanyListCreateView(ListCreateAPIView):
    queryset = Company.objects.all()
    serializer_class = CompanySerializer
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class CompanyRetrieveView(RetrieveAPIView):
    queryset = Company.objects.all()
    serializer_class = CompanySerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'

class ContactListCreateView(ListCreateAPIView):
    queryset = Contact.objects.select_related('company').prefetch_related('emails', 'phones')
    serializer_class = ContactSerializer
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class ContactRetrieveView(RetrieveAPIView):
    queryset = Contact.objects.select_related('company').prefetch_related('emails', 'phones')
    serializer_class = ContactSerializer
    permission_classes = [AllowAny]
    lookup_field = 'id'