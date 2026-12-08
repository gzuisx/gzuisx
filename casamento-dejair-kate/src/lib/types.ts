export type GuestStatus = "pending" | "attending" | "declined";

/** O que o convidado vê sobre o próprio convite (sem dados de outros convites). */
export type PublicInvite = {
  label: string;
  guests: {
    id: string;
    name: string | null;
    isCompanion: boolean;
    status: GuestStatus;
  }[];
  message: string | null;
  lastResponseAt: string | null;
  deadline: string;
  locked: boolean;
};

export type RsvpAnswer = {
  guestId: string;
  attending: boolean;
  /** Apenas para vagas de acompanhante. */
  name?: string;
};

export type RsvpResult = {
  label: string;
  attending: string[];
  declined: string[];
  firstTime: boolean;
};

export type AdminGuest = {
  id: string;
  name: string | null;
  isCompanion: boolean;
  status: GuestStatus;
  respondedAt: string | null;
};

export type AdminInvite = {
  id: string;
  label: string;
  category: string | null;
  code: string;
  linkToken: string;
  phone: string | null;
  notes: string | null;
  guestMessage: string | null;
  firstResponseAt: string | null;
  lastResponseAt: string | null;
  createdAt: string;
  guests: AdminGuest[];
};

export type AdminStats = {
  invites: number;
  invitesAnswered: number;
  people: number;
  attending: number;
  declined: number;
  pending: number;
};
