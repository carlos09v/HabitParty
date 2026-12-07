"use client";

import { useRouter } from "next/navigation";
import { FriendActionConfirmationModal } from "@/components/showcase/FriendActionConfirmationModal";
import { PublicFriendActionButtons } from "@/components/showcase/PublicFriendActionButtons";
import { useConfirmationDialog } from "@/hooks/useConfirmationDialog";
import { useFriendshipMutations } from "@/hooks/useFriendshipMutations";
import type { PublicUserShowcaseData } from "@/types/social";

interface PublicFriendActionsBarProps {
  data: PublicUserShowcaseData;
}

export function PublicFriendActionsBar({ data }: PublicFriendActionsBarProps) {
  const router = useRouter();
  const confirmDialog = useConfirmationDialog<"remove" | "block">();
  const {
    isMutating,
    sendFriendRequest,
    respondFriendRequest,
    removeConnection,
    blockUser,
  } = useFriendshipMutations({ onMutated: () => router.refresh() });

  const displayName = data.user.fullName || data.user.username;

  const handleConfirm = () => {
    confirmDialog.confirm((action) => {
      if (action === "remove" && data.friendshipId) {
        removeConnection(data.friendshipId, false);
      } else if (action === "block") {
        blockUser(data.user.id);
      }
    });
  };

  return (
    <>
      <PublicFriendActionButtons
        data={data}
        isMutating={isMutating}
        onSendRequest={() =>
          sendFriendRequest(
            { username: data.user.username },
            data.user.username,
            data.user.id,
          )
        }
        onRespondRequest={(accept) => {
          if (data.friendshipId) {
            respondFriendRequest(data.friendshipId, accept);
          }
        }}
        onRemoveConnection={(wasBlocked = false) => {
          if (!data.friendshipId) return;
          if (!wasBlocked && data.relationshipStatus === "FRIENDS") {
            confirmDialog.request("remove");
          } else {
            removeConnection(data.friendshipId, wasBlocked);
          }
        }}
        onBlockUser={() => confirmDialog.request("block")}
      />

      <FriendActionConfirmationModal
        pending={
          confirmDialog.pending
            ? {
                type: confirmDialog.pending,
                displayName,
                username: data.user.username,
              }
            : null
        }
        onClose={confirmDialog.close}
        onConfirm={handleConfirm}
      />
    </>
  );
}
