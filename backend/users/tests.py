import json

from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import Role, User, UserRole


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class AuthAPITestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            email="admin@test.com",
            password="TestPass123!",
            first_name="Admin",
            last_name="User",
        )
        admin_role = Role.objects.get(slug=Role.ADMIN)
        UserRole.objects.get_or_create(user=cls.admin, role=admin_role)

    def test_public_register_assigns_user_role_only(self):
        from unittest.mock import patch

        with patch("users.signup_otp.generate_otp_code", return_value="123456"), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            response = self.client.post(
                "/api/users/register/",
                {
                    "email": "patient@test.com",
                    "first_name": "Pat",
                    "last_name": "Ient",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["role_slugs"], ["user"])
        self.assertNotIn("password", response.data)

    def test_public_register_ignores_role_slug_escalation(self):
        from unittest.mock import patch

        with patch("users.signup_otp.generate_otp_code", return_value="123456"), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            response = self.client.post(
                "/api/users/register/",
                {
                    "email": "hacker@test.com",
                    "first_name": "Hack",
                    "last_name": "Er",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                    "role_slug": "admin",
                },
                format="json",
            )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="hacker@test.com")
        self.assertEqual(list(user.role_slugs), ["user"])
        self.assertFalse(user.is_staff)

    def test_jwt_login_and_me(self):
        response = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertIn("user", response.data)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
        me = self.client.get("/api/users/me/")
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data["email"], "admin@test.com")

    def test_jwt_refresh_and_logout(self):
        login = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        refresh = login.data["refresh"]

        refreshed = self.client.post(
            "/api/users/token/refresh/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)
        self.assertIn("access", refreshed.data)

        logout = self.client.post(
            "/api/users/token/logout/",
            {"refresh": refreshed.data.get("refresh", refresh)},
            format="json",
        )
        self.assertEqual(logout.status_code, status.HTTP_204_NO_CONTENT)

    def test_unauthenticated_me_returns_401(self):
        response = self.client.get("/api/users/me/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_during_token_refresh_allows_immediate_staff_login(self):
        first = self._login("admin@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        old_refresh = first.data["refresh"]

        rotated = self.client.post(
            "/api/users/token/refresh/",
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(rotated.status_code, status.HTTP_200_OK)
        self.assertIn("refresh", rotated.data)

        logout = self.client.post(
            "/api/users/token/logout/",
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(logout.status_code, status.HTTP_204_NO_CONTENT)
        admin = User.objects.get(email="admin@test.com")
        self.assertIsNone(admin.last_active_at)

        again = self._login("admin@test.com")
        self.assertEqual(again.status_code, status.HTTP_200_OK)
        self.assertIn("access", again.data)

    def test_second_login_refused_while_first_refresh_token_is_still_active(self):
        first = self._login("admin@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        second = self._login("admin@test.com")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())

        still_active = self.client.post(
            "/api/users/token/refresh/",
            {"refresh": first.data["refresh"]},
            format="json",
        )
        self.assertEqual(still_active.status_code, status.HTTP_200_OK)
        self.assertIn("access", still_active.data)

    def test_staff_second_login_blocked_while_session_active(self):
        first = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        second = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())

    def test_admin_tab_close_logout_allows_immediate_login(self):
        first = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        logout = self.client.post(
            "/api/users/token/logout/",
            data=json.dumps({"refresh": first.data["refresh"]}),
            content_type="application/json",
        )
        self.assertEqual(logout.status_code, status.HTTP_204_NO_CONTENT)

        again = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(again.status_code, status.HTTP_200_OK)
        self.assertIn("access", again.data)

    def test_staff_idle_session_can_be_replaced(self):
        from datetime import timedelta

        from django.utils import timezone

        first = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        admin = User.objects.get(email="admin@test.com")
        admin.last_active_at = timezone.now() - timedelta(minutes=16)
        admin.save(update_fields=["last_active_at"])

        second = self.client.post(
            "/api/users/token/",
            {"email": "admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_200_OK)

        old_refresh = self.client.post(
            "/api/users/token/refresh/",
            {"refresh": first.data["refresh"]},
            format="json",
        )
        self.assertEqual(old_refresh.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_staff_heartbeat_keeps_idle_tab_in_use(self):
        from datetime import timedelta

        from django.utils import timezone

        first = self._login("admin@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        User.objects.filter(email="admin@test.com").update(
            last_active_at=timezone.now() - timedelta(minutes=30)
        )

        refreshed = self.client.post(
            "/api/users/token/refresh/",
            {"refresh": first.data["refresh"]},
            format="json",
        )
        self.assertEqual(refreshed.status_code, status.HTTP_200_OK)
        user = User.objects.get(email="admin@test.com")
        self.assertGreater(user.last_active_at, timezone.now() - timedelta(minutes=2))

        second = self._login("admin@test.com")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())

    def test_patient_can_have_multiple_sessions(self):
        from unittest.mock import patch

        with patch("users.signup_otp.generate_otp_code", return_value="123456"), patch(
            "users.signup_otp.send_clinic_email", return_value=(True, None)
        ):
            register = self.client.post(
                "/api/users/register/",
                {
                    "email": "multi-patient@test.com",
                    "first_name": "Multi",
                    "last_name": "Patient",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                },
                format="json",
            )
        self.assertEqual(register.status_code, status.HTTP_201_CREATED)
        confirm = self.client.post(
            "/api/users/register/confirm-code/",
            {"email": "multi-patient@test.com", "code": "123456"},
            format="json",
        )
        self.assertEqual(confirm.status_code, status.HTTP_200_OK)

        first = self.client.post(
            "/api/users/token/",
            {"email": "multi-patient@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)

        second = self.client.post(
            "/api/users/token/",
            {"email": "multi-patient@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertIn("access", second.data)

    def _login(self, email):
        return self.client.post(
            "/api/users/token/",
            {"email": email, "password": "TestPass123!"},
            format="json",
        )

    def test_superuser_without_admin_role_cannot_double_login(self):
        User.objects.create_superuser(
            email="solo-super@test.com",
            password="TestPass123!",
            first_name="Solo",
            last_name="Super",
        )
        solo = User.objects.get(email="solo-super@test.com")
        self.assertFalse(solo.is_clinic_staff)

        first = self._login("solo-super@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        second = self._login("solo-super@test.com")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())

    def test_missing_last_active_does_not_lock_the_account(self):
        first = self._login("admin@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        User.objects.filter(email="admin@test.com").update(last_active_at=None)

        second = self._login("admin@test.com")
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertIn("access", second.data)

    def test_jwt_request_refreshes_staff_last_active(self):
        from datetime import timedelta

        from django.utils import timezone

        User.objects.create_superuser(
            email="active-super@test.com",
            password="TestPass123!",
            first_name="Active",
            last_name="Super",
        )
        first = self._login("active-super@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        stale = timezone.now() - timedelta(minutes=10)
        User.objects.filter(email="active-super@test.com").update(last_active_at=stale)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {first.data['access']}")
        me = self.client.get("/api/users/me/")
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        user = User.objects.get(email="active-super@test.com")
        self.assertGreater(user.last_active_at, stale)

    def test_dentist_and_receptionist_cannot_double_login(self):
        for slug, email in (
            (Role.DENTIST, "lock-dentist@test.com"),
            (Role.RECEPTIONIST, "lock-recep@test.com"),
        ):
            user = User.objects.create_user(
                email=email,
                password="TestPass123!",
                first_name="Lock",
                last_name=slug,
            )
            UserRole.objects.create(user=user, role=Role.objects.get(slug=slug))
            first = self._login(email)
            self.assertEqual(first.status_code, status.HTTP_200_OK, slug)
            second = self._login(email)
            self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST, slug)
            self.assertIn("currently in use", str(second.data).lower())

    def test_clinic_admin_role_without_superuser_cannot_double_login(self):
        admin = User.objects.create_user(
            email="role-admin@test.com",
            password="TestPass123!",
            first_name="Role",
            last_name="Admin",
        )
        UserRole.objects.create(user=admin, role=Role.objects.get(slug=Role.ADMIN))
        self.assertFalse(admin.is_superuser)
        first = self._login("role-admin@test.com")
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        second = self._login("role-admin@test.com")
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class ReceptionistStaffManagementTestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            email="admin-staff-mgmt@test.com",
            password="TestPass123!",
            first_name="Admin",
            last_name="User",
        )
        admin_role = Role.objects.get(slug=Role.ADMIN)
        UserRole.objects.get_or_create(user=cls.admin, role=admin_role)

        cls.receptionist = User.objects.create_user(
            email="recep-staff-mgmt@test.com",
            password="TestPass123!",
            first_name="Recep",
            last_name="Tionist",
            is_staff=True,
        )
        recep_role = Role.objects.get(slug=Role.RECEPTIONIST)
        UserRole.objects.create(user=cls.receptionist, role=recep_role)

    @classmethod
    def _grant_receptionist_staff_permissions(cls):
        from users.models import ClinicPermission, RolePermission

        role = Role.objects.get(slug=Role.RECEPTIONIST)
        for codename in [
            "users.view",
            "users.create",
            "users.update",
            "users.delete",
            "roles.view",
        ]:
            permission = ClinicPermission.objects.get(codename=codename)
            RolePermission.objects.get_or_create(role=role, permission=permission)

    def _auth(self, email):
        login = self.client.post(
            "/api/users/token/",
            {"email": email, "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

    def test_receptionist_cannot_create_or_list_staff_accounts(self):
        self._auth("recep-staff-mgmt@test.com")
        listing = self.client.get("/api/users/users/")
        self.assertEqual(listing.status_code, status.HTTP_403_FORBIDDEN)
        roles = self.client.get("/api/users/roles/")
        self.assertEqual(roles.status_code, status.HTTP_403_FORBIDDEN)
        for email, role_slug in [
            ("new-dentist-recep@test.com", "dentist"),
            ("new-recep-recep@test.com", "receptionist"),
        ]:
            response = self.client.post(
                "/api/users/users/",
                {
                    "email": email,
                    "first_name": "New",
                    "last_name": "Staff",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                    "role_slug": role_slug,
                },
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN, response.data)
            self.assertFalse(User.objects.filter(email=email).exists())

    def test_receptionist_cannot_create_staff_even_with_leftover_permissions(self):
        from users.models import RolePermission

        role = Role.objects.get(slug=Role.RECEPTIONIST)
        self._grant_receptionist_staff_permissions()
        try:
            self._auth("recep-staff-mgmt@test.com")
            response = self.client.post(
                "/api/users/users/",
                {
                    "email": "leftover-dentist@test.com",
                    "first_name": "Left",
                    "last_name": "Over",
                    "password": "TestPass123!",
                    "password_confirm": "TestPass123!",
                    "role_slug": "dentist",
                },
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
            self.assertFalse(User.objects.filter(email="leftover-dentist@test.com").exists())
        finally:
            RolePermission.objects.filter(
                role=role,
                permission__codename__in=[
                    "users.view",
                    "users.create",
                    "users.update",
                    "users.delete",
                    "roles.view",
                ],
            ).delete()

    def test_receptionist_cannot_create_admin(self):
        self._auth("recep-staff-mgmt@test.com")
        response = self.client.post(
            "/api/users/users/",
            {
                "email": "recep-made-admin@test.com",
                "first_name": "No",
                "last_name": "Admin",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
                "role_slug": "admin",
            },
            format="json",
        )
        self.assertIn(response.status_code, (status.HTTP_400_BAD_REQUEST, status.HTTP_403_FORBIDDEN))
        self.assertFalse(User.objects.filter(email="recep-made-admin@test.com").exists())

    def test_receptionist_cannot_deactivate_dentist(self):
        dentist = User.objects.create_user(
            email="dentist-to-remove@test.com",
            password="TestPass123!",
            first_name="Remove",
            last_name="Me",
            is_staff=True,
        )
        UserRole.objects.create(user=dentist, role=Role.objects.get(slug=Role.DENTIST))

        self._auth("recep-staff-mgmt@test.com")
        response = self.client.delete(f"/api/users/users/{dentist.id}/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        dentist.refresh_from_db()
        self.assertTrue(dentist.is_active)

    def test_receptionist_cannot_deactivate_admin(self):
        self._auth("recep-staff-mgmt@test.com")
        response = self.client.delete(f"/api/users/users/{self.admin.id}/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_role_permission_list_is_limited_to_the_requested_role(self):
        """
        GET ?role=<id> must not include other roles.

        If live testers already removed permissions while this list was unfiltered,
        they may have deleted Dentist, Receptionist, or User links. After deploy,
        re-check those roles or re-seed ROLE_PERMISSIONS.
        """
        self._auth("admin-staff-mgmt@test.com")
        admin_role = Role.objects.get(slug=Role.ADMIN)
        dentist_role = Role.objects.get(slug=Role.DENTIST)
        receptionist_role = Role.objects.get(slug=Role.RECEPTIONIST)

        response = self.client.get(f"/api/users/role-permissions/?role={admin_role.id}")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreater(len(response.data), 0)
        role_ids = {row["role"] for row in response.data}
        self.assertEqual(role_ids, {admin_role.id})
        self.assertNotIn(dentist_role.id, role_ids)
        self.assertNotIn(receptionist_role.id, role_ids)

        invalid = self.client.get("/api/users/role-permissions/?role=not-an-id")
        self.assertEqual(invalid.status_code, status.HTTP_200_OK)
        self.assertEqual(invalid.data, [])

    def test_restore_defaults_resets_only_the_requested_role(self):
        from users.models import ClinicPermission, RolePermission
        from users.permission_data import ROLE_PERMISSIONS

        self._auth("admin-staff-mgmt@test.com")
        dentist = Role.objects.get(slug=Role.DENTIST)
        receptionist = Role.objects.get(slug=Role.RECEPTIONIST)
        admin_role = Role.objects.get(slug=Role.ADMIN)

        extra = ClinicPermission.objects.get(codename="audit.export")
        RolePermission.objects.get_or_create(role=dentist, permission=extra)
        RolePermission.objects.filter(
            role=dentist,
            permission__codename="patients.view",
        ).delete()
        receptionist_before = set(
            RolePermission.objects.filter(role=receptionist).values_list(
                "permission__codename", flat=True
            )
        )

        restored = self.client.post(
            "/api/users/role-permissions/restore_defaults/",
            {"role": dentist.id},
            format="json",
        )
        self.assertEqual(restored.status_code, status.HTTP_200_OK)
        dentist_now = set(
            RolePermission.objects.filter(role=dentist).values_list(
                "permission__codename", flat=True
            )
        )
        self.assertEqual(dentist_now, set(ROLE_PERMISSIONS["dentist"]))
        self.assertEqual(
            set(
                RolePermission.objects.filter(role=receptionist).values_list(
                    "permission__codename", flat=True
                )
            ),
            receptionist_before,
        )

        RolePermission.objects.filter(role=admin_role).exclude(
            permission__codename="permissions.view"
        ).delete()
        admin_restored = self.client.post(
            "/api/users/role-permissions/restore_defaults/",
            {"role": admin_role.id},
            format="json",
        )
        self.assertEqual(admin_restored.status_code, status.HTTP_200_OK)
        self.assertTrue(
            RolePermission.objects.filter(
                role=admin_role,
                permission__codename="permissions.view",
            ).exists()
        )
        self.assertEqual(
            set(
                RolePermission.objects.filter(role=admin_role).values_list(
                    "permission__codename", flat=True
                )
            ),
            set(ROLE_PERMISSIONS["admin"]),
        )

        unknown = Role.objects.create(name="Temp role", slug="temp-role")
        rejected = self.client.post(
            "/api/users/role-permissions/restore_defaults/",
            {"role": unknown.id},
            format="json",
        )
        self.assertEqual(rejected.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(RolePermission.objects.filter(role=unknown).exists())

    def test_admin_cannot_drop_permissions_view(self):
        from users.models import ClinicPermission, RolePermission

        self._auth("admin-staff-mgmt@test.com")
        admin_role = Role.objects.get(slug=Role.ADMIN)
        link = RolePermission.objects.get(
            role=admin_role,
            permission=ClinicPermission.objects.get(codename="permissions.view"),
        )
        response = self.client.delete(f"/api/users/role-permissions/{link.id}/")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(RolePermission.objects.filter(pk=link.id).exists())

    def test_receptionist_cannot_deactivate_self(self):
        self._auth("recep-staff-mgmt@test.com")
        response = self.client.delete(f"/api/users/users/{self.receptionist.id}/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


@override_settings(ALLOWED_HOSTS=["testserver", "localhost", "127.0.0.1"])
class UserCRUDAPITestCase(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(
            email="admin-crud@test.com",
            password="TestPass123!",
            first_name="Admin",
            last_name="CRUD",
        )
        admin_role = Role.objects.get(slug=Role.ADMIN)
        UserRole.objects.get_or_create(user=cls.admin, role=admin_role)

    def _auth_as_admin(self):
        login = self.client.post(
            "/api/users/token/",
            {"email": "admin-crud@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

    def test_admin_user_crud(self):
        self._auth_as_admin()

        create = self.client.post(
            "/api/users/users/",
            {
                "email": "receptionist@test.com",
                "first_name": "Recep",
                "last_name": "Tionist",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
                "role_slug": "receptionist",
            },
            format="json",
        )
        self.assertEqual(create.status_code, status.HTTP_201_CREATED)

        user = User.objects.get(email="receptionist@test.com")
        detail = self.client.get(f"/api/users/users/{user.id}/")
        self.assertEqual(detail.status_code, status.HTTP_200_OK)

        update = self.client.patch(
            f"/api/users/users/{user.id}/",
            {"phone": "09170000000"},
            format="json",
        )
        self.assertEqual(update.status_code, status.HTTP_200_OK)
        self.assertEqual(update.data["phone"], "09170000000")

        delete = self.client.delete(f"/api/users/users/{user.id}/")
        self.assertEqual(delete.status_code, status.HTTP_204_NO_CONTENT)
        user.refresh_from_db()
        self.assertIsNotNone(user.deleted_at)
        self.assertFalse(user.is_active)

    def test_admin_can_create_dentist_via_api(self):
        self._auth_as_admin()
        response = self.client.post(
            "/api/users/users/",
            {
                "email": "dentist@test.com",
                "first_name": "Den",
                "last_name": "Tist",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
                "role_slug": "dentist",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email="dentist@test.com")
        self.assertIn("dentist", user.role_slugs)

    def test_superuser_can_create_admin_without_superuser_flag(self):
        self._auth_as_admin()
        response = self.client.post(
            "/api/users/users/",
            {
                "email": "clinic-admin@test.com",
                "first_name": "Clinic",
                "last_name": "Admin",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
                "role_slug": "admin",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        created = User.objects.get(email="clinic-admin@test.com")
        self.assertFalse(created.is_superuser)
        self.assertTrue(created.is_staff)
        self.assertIn("admin", created.role_slugs)

        self.client.credentials()
        first = self.client.post(
            "/api/users/token/",
            {"email": "clinic-admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        second = self.client.post(
            "/api/users/token/",
            {"email": "clinic-admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.assertEqual(second.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("currently in use", str(second.data).lower())

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {first.data['access']}")
        blocked = self.client.post(
            "/api/users/users/",
            {
                "email": "second-admin@test.com",
                "first_name": "Second",
                "last_name": "Admin",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
                "role_slug": "admin",
            },
            format="json",
        )
        self.assertEqual(blocked.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email="second-admin@test.com").exists())

    def test_clinic_admin_cannot_create_admin_via_api(self):
        clinic_admin = User.objects.create_user(
            email="plain-admin@test.com",
            password="TestPass123!",
            first_name="Plain",
            last_name="Admin",
            is_staff=True,
        )
        UserRole.objects.create(user=clinic_admin, role=Role.objects.get(slug=Role.ADMIN))
        login = self.client.post(
            "/api/users/token/",
            {"email": "plain-admin@test.com", "password": "TestPass123!"},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
        response = self.client.post(
            "/api/users/users/",
            {
                "email": "fake-admin@test.com",
                "first_name": "Fake",
                "last_name": "Admin",
                "password": "TestPass123!",
                "password_confirm": "TestPass123!",
                "role_slug": "admin",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(User.objects.filter(email="fake-admin@test.com").exists())

    def test_list_users_is_paginated(self):
        self._auth_as_admin()
        response = self.client.get("/api/users/users/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertIn("count", response.data)
