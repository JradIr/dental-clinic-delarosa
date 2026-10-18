import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { staffBillingService } from '../services';
import { QUERY_KEYS } from '../utils/constants';
import { patchListRecord, refetchClinicRecords } from '../utils/queryRefresh';

export function useStaffBilling(params = {}, { enabled = true } = {}) {
  return useQuery({
    queryKey: QUERY_KEYS.staffBilling(params),
    queryFn: async () => {
      const { data } = await staffBillingService.list(params);
      return data;
    },
    enabled,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}

export function useCreateStaffBilling() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => staffBillingService.create(payload),
    onSuccess: () => refetchClinicRecords(queryClient),
  });
}

export function useUpdateStaffBilling() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => staffBillingService.update(id, data),
    onSuccess: (response, { id }) => {
      const saved = response?.data;
      if (saved) {
        queryClient.setQueriesData({ queryKey: ['staff-billing'] }, (current) =>
          patchListRecord(current, id, saved),
        );
      }
      return refetchClinicRecords(queryClient);
    },
  });
}
