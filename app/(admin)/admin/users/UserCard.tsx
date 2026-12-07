import type { ActiveUser } from "@/types/users";
import Image from "next/image";
import trash from "@/assets/images/accounts/trash.svg";
import { CardEmail, CardInfo, CardRestaurant } from "../accounts/styles";
import { DeleteButton, UserCardContainer, UserName } from "./styles";

export default function UserCard({ user }: { user: ActiveUser }) {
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

      <DeleteButton
        type="button"
        aria-label={`Delete account for ${user.name || user.email}`}
      >
        <Image src={trash} alt="" width={24} height={24} />
      </DeleteButton>
    </UserCardContainer>
  );
}
