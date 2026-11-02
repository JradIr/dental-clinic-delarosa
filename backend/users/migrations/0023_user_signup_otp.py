from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("users", "0022_user_last_active_at"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="signup_otp_hash",
            field=models.CharField(blank=True, default="", max_length=256),
        ),
        migrations.AddField(
            model_name="user",
            name="signup_otp_expires_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="user",
            name="signup_otp_attempts",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="user",
            name="signup_otp_sent_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
