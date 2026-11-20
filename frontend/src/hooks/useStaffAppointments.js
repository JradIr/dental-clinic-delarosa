import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { staffAppointmentsService } from '../services';
import { QUERY_KEYS } from '../utils/constants';
import { patchListRecord, refetchClinicRecords } from '../utils/queryRefresh';

const liveListOptions = {
  staleTime: 0,
  refetchOnMount: 'always',
  refetchOnWindowFocus: true,
};

const cachedStaffListOptions = {
  staleTime: 60_000,
  placeholderData: keepPreviousData,
  refetchOnMount: true,
  refetchOnWindowFocus: true,
};

export function useStaffAppointments(params = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.staffAppointments(params),
    queryFn: async () => {
      const { data } = await staffAppointmentsService.list(params);
      return data;
    },
    enabled,
    ...cachedStaffListOptions,
  });
}

function invalidateClinicDayQueries(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['clinic-closures'] });
  queryClient.invalidateQueries({ queryKey: ['staff-schedule'] });
  queryClient.invalidateQueries({ queryKey: ['staff-slots'] });
  queryClient.invalidateQueries({ queryKey: ['slots'] });
}

export function useCloseClinicDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => staffAppointmentsService.closeClinicDay(payload),
    onSuccess: () => invalidateClinicDayQueries(queryClient),
  });
}

export function useOpenClinicDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (date) => staffAppointmentsService.openClinicDay(date),
    onSuccess: () => invalidateClinicDayQueries(queryClient),
  });
}

export function useStaffSchedule(date) {
  return useQuery({
    queryKey: QUERY_KEYS.staffSchedule(date),
    queryFn: async () => {
      const { data } = await staffAppointmentsService.getSchedule(date);
      return data;
    },
    enabled: Boolean(date),
    ...liveListOptions,
  });
}

export function useStaffSlots(date, durationMinutes, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.staffSlots(date, durationMinutes),
    queryFn: async () => {
      const { data } = await staffAppointmentsService.getSlots(date, durationMinutes);
      return data;
    },
    enabled: Boolean(date) && durationMinutes > 0 && enabled,
  });
}

export function useStaffWaitingList(params = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.staffWaitingList(params),
    queryFn: async () => {
      const { data } = await staffAppointmentsService.getWaitingList(params);
      return data;
    },
  });
}

export function useCancelEntireBracesPlan(patientId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ planId, reason }) =>
      staffAppointmentsService.cancelBracesPlan(planId, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.bracesPlans(patientId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
      return refetchClinicRecords(queryClient);
    },
  });
}

export function useStaffBracesPlans(patientId, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.bracesPlans(patientId),
    enabled: Boolean(patientId) && enabled,
    queryFn: async () => {
      const { data } = await staffAppointmentsService.listBracesPlans(patientId);
      return data;
    },
  });
}

export function useCreateStaffAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => staffAppointmentsService.create(payload),
    onSuccess: () => refetchClinicRecords(queryClient),
  });
}

export function useUpdateStaffAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => staffAppointmentsService.update(id, data),
    onSuccess: (response, { id }) => {
      const saved = response?.data;
      if (saved) {
        queryClient.setQueriesData({ queryKey: ['staff-appointments'] }, (current) =>
          patchListRecord(current, id, saved),
        );
        queryClient.setQueriesData({ queryKey: ['staff-schedule'] }, (current) =>
          patchListRecord(current, id, saved),
        );
      }
      return refetchClinicRecords(queryClient);
    },
  });
}

export function useConfirmCashAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => staffAppointmentsService.confirmCash(id),
    onSuccess: () => refetchClinicRecords(queryClient),
  });
}

export function useCancelStaffAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => staffAppointmentsService.cancel(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
      return refetchClinicRecords(queryClient);
    },
  });
}

export function useRescheduleStaffAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => staffAppointmentsService.reschedule(id, data),
    onSuccess: () => refetchClinicRecords(queryClient),
  });
}

export function useConfirmAppointmentChangeRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => staffAppointmentsService.confirmChangeRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
      queryClient.invalidateQueries({ queryKey: ['braces-plans'] });
      return refetchClinicRecords(queryClient);
    },
  });
}

export function useDeclineAppointmentChangeRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => staffAppointmentsService.declineChangeRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
      queryClient.invalidateQueries({ queryKey: ['braces-plans'] });
      return refetchClinicRecords(queryClient);
    },
  });
}

export function useDeactivateStaffWaitingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => staffAppointmentsService.deactivateWaitingList(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-waiting-list'] });
    },
  });
}

export function useBookStaffWaitingList() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => staffAppointmentsService.bookWaitingList(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-waiting-list'] });
      queryClient.invalidateQueries({ queryKey: ['staff-appointments'] });
      queryClient.invalidateQueries({ queryKey: ['staff-schedule'] });
    },
  });
}
