import type { ActiveUser } from "@/types/users";
import { CardEmail, CardInfo, CardRestaurant } from "../accounts/styles";
import DeleteUserDialog from "./DeleteUserDialog";
import { UserCardContainer, UserName } from "./styles";

export default function UserCard({
  user,
  isCurrentUser,
}: {
  user: ActiveUser;
  isCurrentUser: boolean;
}) {
  return (
    <UserCardContainer $selected={false}>
      <CardInfo>
        <UserName>{user.name || user.email}</UserName>

        {user.isAdmin ? (
          <CardRestaurant>Administrator</CardRestaurant>
        ) : (
          <>
            <CardEmail>{user.email}</CardEmail>
            <CardRestaurant>
              {user.restaurantName ? `Chef @ ${user.restaurantName}` : "Chef"}
            </CardRestaurant>
          </>
        )}
      </CardInfo>

      {!isCurrentUser && <DeleteUserDialog user={user} />}
    </UserCardContainer>
  );
}
