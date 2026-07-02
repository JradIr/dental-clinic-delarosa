import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import DentistCard from '../../components/dentists/DentistCard';
import { useDentistDirectory } from '../../hooks/useDentists';

export default function PatientDentistsPage() {
  const dentists = useDentistDirectory();
  const list = dentists.data?.results ?? [];
  const singleDentist = list.length === 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title={singleDentist ? 'Your dentist' : 'Our dentists'}
        subtitle={
          singleDentist
            ? 'Learn about your clinic dentist before you book'
            : 'Learn about our dental team before you book'
        }
      />

      <QueryState
        isLoading={dentists.isLoading}
        isError={dentists.isError}
        error={dentists.error}
        onRetry={() => dentists.refetch()}
        isEmpty={!dentists.isLoading && list.length === 0}
        emptyTitle="Meet our dental team soon"
        emptyDescription="The clinic is setting up dentist profiles. You can still book an appointment — a dentist will be assigned to your visit."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {list.map((dentist) => (
            <DentistCard key={dentist.id} dentist={dentist} />
          ))}
        </div>
      </QueryState>

      <p className="text-sm">
        <Link to="/patient/book" className="text-clinic-500 hover:text-clinic-700">
          Ready to book? Go to appointment booking →
        </Link>
      </p>
    </div>
  );
}
