import { Info, KeyRound, LogOut, Send, UserRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useVersion } from "@/hooks/queries";
import { ru, versionLine } from "@/i18n/ru";

export interface AccountMenuProps {
  email: string | null;
  /** The line under the email: role, access end, jobs left. */
  account: string | null;
  guest?: boolean;
  onLead?(): void;
  onAbout?(): void;
}

/** The avatar in the panel's header; a click shows who is signed in, their limits, the version deployed and «Выйти». */
export function AccountMenu({ email, account, guest = false, onLead, onAbout }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="avatar" aria-label={ru.account} title={guest ? ru.guestAccount : (email ?? ru.account)} data-testid="account-menu">
          <UserRound />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="account-popover">
        {onAbout && <Button variant="ghost" onClick={() => { setOpen(false); onAbout(); }} data-testid="account-about"><Info />{ru.about}</Button>}
        {onLead && <Button variant="ghost" onClick={() => { setOpen(false); onLead(); }} data-testid="account-lead"><Send />{ru.leadCta}</Button>}
        {guest ? (
          <>
            <div className="account-email" data-testid="guest-account">{ru.guestAccount}</div>
            <a className="account-logout" href="/login" data-testid="guest-login">
              <KeyRound />
              {ru.loginByKey}
            </a>
          </>
        ) : (
          <>
            <div className="account-email" data-testid="user-email">{email ?? "—"}</div>
            {account && <div className="account-role" data-testid="user-role">{account}</div>}
            {/* not the API: the Worker's page that drops the session cookie */}
            <a className="account-logout" href="/logout">
              <LogOut />
              {ru.logout}
            </a>
          </>
        )}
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
