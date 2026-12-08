import type { Metadata } from "next";
import { UsersThree } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { FriendList, PersonRow } from "@/components/friends/FriendsPanels";
import { getMe } from "@/lib/data/me";
import { getMyFriends } from "@/lib/data/friends";

export const metadata: Metadata = { title: "Draugi" };

const heading = "mb-3 font-display text-xl font-bold";

// Draugi, pieprasījumi un bloķētie vienā lapā (BACKLOG punkts 9).
export default async function FriendsPage() {
  const me = await getMe();
  if (!me) {
    return (
      <>
        <PageHeader title="Draugi" icon={<UsersThree weight="fill" size={22} />} />
        <div className="p-6">
          <p className="mb-4 text-muted">Ienāc, lai pievienotu draugus.</p>
          <ButtonLink href="/ienakt">Ienākt</ButtonLink>
        </div>
      </>
    );
  }
  const { friends, incoming, outgoing, blocked } = await getMyFriends();

  return (
    <>
      <PageHeader title="Draugi" icon={<UsersThree weight="fill" size={22} />} />
      <div className="mx-auto w-full max-w-2xl flex-1 space-y-8 overflow-y-auto px-3 py-5 md:px-6">
        <section aria-labelledby="draugi-saraksts">
          <h2 id="draugi-saraksts" className={heading}>
            Draugi ({friends.length})
          </h2>
          {friends.length === 0 ? (
            <p className="text-muted">Draugu vēl nav. Atver kāda profilu un spied &quot;Pievienot draugu&quot;.</p>
          ) : (
            <FriendList friends={friends} />
          )}
        </section>

        <section aria-labelledby="draugi-pieprasijumi">
          <h2 id="draugi-pieprasijumi" className={heading}>
            Pieprasījumi
          </h2>
          {incoming.length === 0 && outgoing.length === 0 ? (
            <p className="text-muted">Jaunu pieprasījumu nav. Cilvēkus vari atrast ar Meklēt.</p>
          ) : (
            <div className="space-y-4">
              {incoming.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-muted">Tev sūtīja ({incoming.length})</h3>
                  <ul className="space-y-1">
                    {incoming.map((p) => (
                      <PersonRow key={p.id} person={p} kind="incoming" />
                    ))}
                  </ul>
                </div>
              )}
              {outgoing.length > 0 && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-muted">Tu sūtīji ({outgoing.length})</h3>
                  <ul className="space-y-1">
                    {outgoing.map((p) => (
                      <PersonRow key={p.id} person={p} kind="outgoing" />
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {blocked.length > 0 && (
          <section aria-labelledby="draugi-bloketie">
            <h2 id="draugi-bloketie" className={heading}>
              Bloķētie
            </h2>
            <ul className="space-y-1">
              {blocked.map((p) => (
                <PersonRow key={p.id} person={p} kind="blocked" />
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
