import { UsersTable } from '@/features/admin/components/UsersTable';
import { listUsers } from '@/features/users/queries';

export const instant = false;

export default async function UsersPage() {
  const users = await listUsers();
  return <UsersTable users={users} />;
}
