import { LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useVersion } from "@/hooks/queries";
import { ru, versionLine } from "@/i18n/ru";

export interface AccountMenuProps {
  email: string | null;
  /** The line under the email: role, access end, jobs left. */
  account: string | null;
}

/** The avatar in the panel's header; a click shows who is signed in, their limits, the version deployed and «Выйти». */
export function AccountMenu({ email, account }: AccountMenuProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="avatar" aria-label={ru.account} title={email ?? ru.account} data-testid="account-menu">
          <UserRound />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="account-popover">
        <div className="account-email" data-testid="user-email">
          {email ?? "—"}
        </div>
        {account && (
          <div className="account-role" data-testid="user-role">
            {account}
          </div>
        )}
        {/* not the API: the Worker's page that drops the session cookie */}
        <a className="account-logout" href="/logout">
          <LogOut />
          {ru.logout}
        </a>
        <AppVersion />
      </PopoverContent>
    </Popover>
  );
}

/** Mounted only while the menu is open: the version is asked for then, not on every page load. */
function AppVersion() {
  const { data } = useVersion();
  const line = data && versionLine(data);
  if (!line) return null;
  return (
    <div className="account-version" data-testid="app-version" title={data.worker_version ?? undefined}>
      {line}
    </div>
  );
}
