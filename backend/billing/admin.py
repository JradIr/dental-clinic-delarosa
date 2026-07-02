from django.contrib import admin

from .models import BillingRecord, ClinicPaymentConfig, DownPaymentRequest, PaymentSubmission

admin.site.register(BillingRecord)
admin.site.register(DownPaymentRequest)
admin.site.register(ClinicPaymentConfig)
admin.site.register(PaymentSubmission)
