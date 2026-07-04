import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { clinicalService } from '../services';
import { QUERY_KEYS } from '../utils/constants';

export function useDentalChart(patientId, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.patientDentalChart(patientId),
    queryFn: async () => {
      const { data } = await clinicalService.getDentalChart(patientId);
      return data;
    },
    enabled: Boolean(patientId) && enabled,
  });
}

export function useUpdateDentalChart(patientId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data) => clinicalService.updateDentalChart(patientId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.patientDentalChart(patientId) });
    },
  });
}

export function usePatientInformedConsent(patientId, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.patientInformedConsent(patientId),
    queryFn: async () => {
      const { data } = await clinicalService.getPatientInformedConsent(patientId);
      return data;
    },
    enabled: Boolean(patientId) && enabled,
  });
}
