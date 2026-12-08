import { NextResponse } from "next/server";

// Publishing is deliberately not wired yet.
//
// A static build means a save is not a change: something has to rebuild and
// deploy. That trigger is the host's Git link, and the project that owns the
// public domain does not have one — so a commit today would fire nothing.
// Wire this to the GitHub contents API once Petra's project is linked to
// github.com/elekpetra99/elekpetra on branch main.
export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      reason: "no_git_link",
      message:
        "A közzététel még nincs bekötve: a repóhoz nincs git-link, ezért egy mentés sem indítana buildet.",
    },
    { status: 501 }
  );
}
