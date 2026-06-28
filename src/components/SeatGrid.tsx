import { useEffect, useState } from 'react';

type SeatStatus = 'AVAILABLE' | 'LOCKED' | 'BOOKED';

interface Seat {
  id: string;
  status: SeatStatus;
  locked_by: string | null;
}

interface SeatUpdateMessage {
  id: string;
  status: SeatStatus;
  user_id: string | null;
}

interface SeatGridProps {
  userId: string;
  onSeatLocked: (seatId: string) => void;
}

const ROWS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const COLUMNS = 10;
const WS_URL = 'ws://localhost:8080';
const API_BASE_URL = 'http://localhost:8080';

/**
 * Builds the initial 100-seat grid (A1...J10), all AVAILABLE.
 * Row/column scheme matches the backend's init.sql seed exactly.
 */
function buildInitialSeats(): Seat[] {
  const seats: Seat[] = [];

  for (const row of ROWS) {
    for (let col = 1; col <= COLUMNS; col++) {
      seats.push({
        id: `${row}${col}`,
        status: 'AVAILABLE',
        locked_by: null,
      });
    }
  }

  return seats;
}

const SEAT_STYLES: Record<SeatStatus, string> = {
  AVAILABLE: 'bg-gray-200 hover:bg-gray-300 cursor-pointer',
  LOCKED: 'bg-orange-400 cursor-not-allowed',
  BOOKED: 'bg-red-600 cursor-not-allowed',
};

function SeatGrid({ userId, onSeatLocked }: SeatGridProps) {
  const [seats, setSeats] = useState<Seat[]>(buildInitialSeats);
  const [pendingSeatId, setPendingSeatId] = useState<string | null>(null);

  useEffect(() => {
    const ws = new WebSocket(WS_URL);

    ws.onmessage = (event: MessageEvent<string>) => {
      let update: SeatUpdateMessage;

      try {
        update = JSON.parse(event.data);
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
        return;
      }

      setSeats((prevSeats) =>
        prevSeats.map((seat) =>
          seat.id === update.id
            ? { ...seat, status: update.status, locked_by: update.user_id }
            : seat
        )
      );
    };

    ws.onerror = (err) => {
      console.error('WebSocket error:', err);
    };

    return () => {
      ws.close();
    };
  }, []);

  /**
   * Attempts to lock a seat on the backend. On success, the WebSocket
   * broadcast will update this seat's status in state, and the parent
   * is notified so it can open the checkout modal. On failure (e.g.
   * someone else locked it a moment earlier), we surface a brief
   * console warning — the WebSocket update will still correct this
   * seat's displayed status shortly regardless.
   */
  async function handleSeatClick(seatId: string) {
    if (pendingSeatId) return; // a lock request is already in flight

    setPendingSeatId(seatId);

    try {
      const response = await fetch(`${API_BASE_URL}/api/seats/${seatId}/lock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locked_by: userId }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        console.warn(`Could not lock seat ${seatId}:`, body?.message || response.status);
        return;
      }

      onSeatLocked(seatId);
    } catch (err) {
      console.error(`Failed to lock seat ${seatId}:`, err);
    } finally {
      setPendingSeatId(null);
    }
  }

  return (
    <div className="grid grid-cols-10 gap-2">
      {seats.map((seat) => (
        <button
          key={seat.id}
          type="button"
          disabled={seat.status !== 'AVAILABLE' || pendingSeatId !== null}
          title={`${seat.id} — ${seat.status}`}
          onClick={() => handleSeatClick(seat.id)}
          className={`flex h-8 w-8 items-center justify-center rounded text-[10px] font-medium text-gray-800 transition-colors ${SEAT_STYLES[seat.status]} ${
            pendingSeatId === seat.id ? 'animate-pulse' : ''
          }`}
        >
          {seat.id}
        </button>
      ))}
    </div>
  );
}

export default SeatGrid;