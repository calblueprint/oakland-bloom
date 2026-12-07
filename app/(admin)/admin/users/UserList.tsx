import type { ActiveUser } from "@/types/users";
import { EmptyState } from "../accounts/styles";
import { UsersList } from "./styles";
import UserCard from "./UserCard";

export default function UserList({
  users,
  currentUserId,
}: {
  users: ActiveUser[];
  currentUserId: string;
}) {
  if (users.length === 0) {
    return <EmptyState>No active users found.</EmptyState>;
  }

  return (
    <UsersList>
      {users.map(user => (
        <UserCard
          key={user.userId}
          user={user}
          isCurrentUser={user.userId === currentUserId}
        />
      ))}
    </UsersList>
  );
}
