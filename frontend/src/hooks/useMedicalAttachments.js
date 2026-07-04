import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { medicalService } from '../services';
import { QUERY_KEYS } from '../utils/constants';
import { unwrapList } from '../utils/formatters';

export function useMyMedicalAttachments() {
  return useQuery({
    queryKey: QUERY_KEYS.myMedicalAttachments,
    queryFn: async () => {
      const { data } = await medicalService.listMine();
      return unwrapList(data);
    },
  });
}

export function useUploadMedicalAttachment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData) => medicalService.upload(formData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.myMedicalAttachments });
    },
  });
}

export function useDeleteMedicalAttachment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => medicalService.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.myMedicalAttachments });
    },
  });
}

export function usePatientMedicalAttachments(patientId, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.patientMedicalAttachments(patientId),
    queryFn: async () => {
      const { data } = await medicalService.listForPatient(patientId);
      return unwrapList(data);
    },
    enabled: Boolean(patientId) && enabled,
  });
}
