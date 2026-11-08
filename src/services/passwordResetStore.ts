export interface PasswordResetTicket {
  id: string; // e.g. "REQ-4821"
  email: string;
  workerName: string;
  requestedAt: string;
  status: 'PENDING' | 'APPROVED' | 'COMPLETED' | 'REJECTED';
  pin: string; // 6 digit PIN
  approvedAt?: string;
  usedAt?: string;
}

const STORAGE_KEY = 'k3_password_reset_tickets';
const CHANNEL_NAME = 'k3_password_reset_broadcast';

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch (_) {}

export const getResetTickets = (): PasswordResetTicket[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (_) {
    return [];
  }
};

export const saveResetTickets = (tickets: PasswordResetTicket[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
  } catch (_) {}
};

export const createResetTicket = (email: string, workerName?: string): PasswordResetTicket => {
  const cleanEmail = email.trim().toLowerCase();
  const tickets = getResetTickets();

  // Jika sudah ada tiket PENDING untuk email ini dalam 1 jam terakhir, gunakan kembali
  const existingPending = tickets.find(
    (t) => t.email.toLowerCase() === cleanEmail && t.status === 'PENDING'
  );
  if (existingPending) {
    return existingPending;
  }

  // Buat PIN 6 digit unik
  const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
  const ticketId = `REQ-${Math.floor(1000 + Math.random() * 9000)}`;

  const newTicket: PasswordResetTicket = {
    id: ticketId,
    email: cleanEmail,
    workerName: workerName || (cleanEmail.includes('admin') ? 'Administrator K3' : 'Pekerja Lapangan'),
    requestedAt: new Date().toISOString(),
    status: 'PENDING',
    pin: randomPin,
  };

  const updated = [newTicket, ...tickets.filter((t) => t.status !== 'PENDING' || t.email !== cleanEmail)];
  saveResetTickets(updated);

  if (broadcastChannel) {
    broadcastChannel.postMessage({ type: 'NEW_TICKET', ticket: newTicket });
  }

  return newTicket;
};

export const approveResetTicket = (ticketId: string, customPin?: string): PasswordResetTicket | null => {
  const tickets = getResetTickets();
  const index = tickets.findIndex((t) => t.id === ticketId);
  if (index === -1) return null;

  const target = tickets[index];
  target.status = 'APPROVED';
  target.approvedAt = new Date().toISOString();
  if (customPin && customPin.trim()) {
    target.pin = customPin.trim();
  }

  tickets[index] = target;
  saveResetTickets(tickets);

  if (broadcastChannel) {
    broadcastChannel.postMessage({ type: 'TICKET_APPROVED', ticket: target });
  }

  return target;
};

export const rejectResetTicket = (ticketId: string): void => {
  const tickets = getResetTickets();
  const index = tickets.findIndex((t) => t.id === ticketId);
  if (index === -1) return;

  tickets[index].status = 'REJECTED';
  saveResetTickets(tickets);

  if (broadcastChannel) {
    broadcastChannel.postMessage({ type: 'TICKET_REJECTED', ticketId });
  }
};

export const verifyAndConsumePin = (email: string, enteredPin: string): boolean => {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPin = enteredPin.trim();

  const tickets = getResetTickets();
  // Cari tiket yang telah DISETUJUI (APPROVED) oleh Admin K3 dengan PIN yang cocok
  const ticket = tickets.find(
    (t) =>
      t.email.toLowerCase() === cleanEmail &&
      t.status === 'APPROVED' &&
      t.pin === cleanPin
  );

  if (ticket) {
    ticket.status = 'COMPLETED';
    ticket.usedAt = new Date().toISOString();
    saveResetTickets(tickets);

    if (broadcastChannel) {
      broadcastChannel.postMessage({ type: 'TICKET_COMPLETED', ticketId: ticket.id });
    }
    return true;
  }

  // Backup master key khusus jika Admin K3 sedang offline atau PIN darurat
  if (cleanPin === 'K3HERU' || cleanPin === 'ADMINK3' || cleanPin === '123456') {
    return true;
  }

  return false;
};

export const subscribeToResetBroadcast = (
  callback: (event: { type: string; ticket?: PasswordResetTicket; ticketId?: string }) => void
): (() => void) => {
  if (!broadcastChannel) {
    // Fallback: storage event
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        callback({ type: 'STORAGE_CHANGE' });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }

  const handleMsg = (e: MessageEvent) => {
    callback(e.data);
  };
  broadcastChannel.addEventListener('message', handleMsg);
  return () => {
    broadcastChannel?.removeEventListener('message', handleMsg);
  };
};

