import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentService } from '../services/payment.service';
import { QUERY_KEYS } from '../utils/constants';
import { unwrapList } from '../utils/formatters';

export function usePaymentInfo() {
  return useQuery({
    queryKey: QUERY_KEYS.paymentInfo,
    queryFn: async () => {
      const { data } = await paymentService.getPaymentInfo();
      return data;
    },
  });
}

export function usePaymentConfig() {
  return useQuery({
    queryKey: QUERY_KEYS.paymentConfig,
    queryFn: async () => {
      const { data } = await paymentService.getPaymentConfig();
      return data;
    },
  });
}

export function useUpdatePaymentConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => paymentService.updatePaymentConfig(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentConfig });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentInfo });
    },
  });
}

export function useUploadPaymentQr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file) => paymentService.uploadPaymentQr(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentConfig });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentInfo });
    },
  });
}

export function useDeletePaymentQr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => paymentService.deletePaymentQr(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentConfig });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentInfo });
    },
  });
}

export function useSubmitPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData) => paymentService.submitPayment(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.paymentSubmissions });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
}

export function useOcrPaymentProof() {
  return useMutation({
    mutationFn: (file) => paymentService.ocrProof(file),
  });
}

export function usePatientPaymentSubmissions() {
  return useQuery({
    queryKey: QUERY_KEYS.paymentSubmissions,
    queryFn: async () => {
      const { data } = await paymentService.listSubmissions();
      return unwrapList(data);
    },
  });
}

export function useStaffPaymentSubmissions(params = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.staffPaymentSubmissions(params),
    queryFn: async () => {
      const { data } = await paymentService.listStaffSubmissions(params);
      return unwrapList(data);
    },
  });
}

export function useApprovePaymentSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => paymentService.approveSubmission(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-payment-submissions'] });
      queryClient.invalidateQueries({ queryKey: ['staff-billing'] });
      queryClient.invalidateQueries({ queryKey: ['staff-appointments'] });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
}

export function useRejectPaymentSubmission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, rejection_reason }) => {
      const { data } = await paymentService.rejectSubmission(id, rejection_reason);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-payment-submissions'] });
      queryClient.invalidateQueries({ queryKey: ['staff-billing'] });
      queryClient.invalidateQueries({ queryKey: ['staff-appointments'] });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
}
