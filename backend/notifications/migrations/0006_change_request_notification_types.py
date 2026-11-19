from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("notifications", "0005_gcash_booking_notification_type"),
    ]

    operations = [
        migrations.AlterField(
            model_name="notification",
            name="notification_type",
            field=models.CharField(
                choices=[
                    ("appointment_confirmed", "Appointment confirmed"),
                    ("appointment_cancelled", "Appointment cancelled"),
                    ("appointment_reminder", "Appointment reminder"),
                    ("follow_up_reminder", "Follow-up reminder"),
                    ("waiting_list_slot", "Waiting list slot available"),
                    ("payment_approved", "Payment approved"),
                    ("payment_rejected", "Payment rejected"),
                    ("patient_cancelled_appointment", "Patient cancelled appointment"),
                    ("cash_booking", "Cash booking created"),
                    ("gcash_booking", "GCash booking created"),
                    ("cash_confirmed", "Cash confirmed"),
                    ("cancellation_rejected", "Cancellation rejected"),
                    ("appointment_change_requested", "Appointment change requested"),
                    ("appointment_change_declined", "Appointment change declined"),
                ],
                max_length=40,
            ),
        ),
    ]
