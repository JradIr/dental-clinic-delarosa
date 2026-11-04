import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingService } from '../services';
import { QUERY_KEYS } from '../utils/constants';
import { unwrapList } from '../utils/formatters';

export function useBilling() {
  return useQuery({
    queryKey: QUERY_KEYS.billing,
    queryFn: async () => {
      const { data } = await billingService.list();
      return unwrapList(data);
    },
  });
}

export function usePayAtClinic() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => billingService.payAtClinic(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.billing });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    },
  });
}
