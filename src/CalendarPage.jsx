import { useState, useEffect, useMemo } from 'react';
import axios from 'axios';

const BOOKINGS_URL = 'http://localhost:5001/api/bookings';

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function getISTNow() {
  const now = new Date();
  return new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
}

function to12Hour(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function dateKey(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function statusDotClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'pending') return 'dot-pending';
  if (s === 'booked') return 'dot-booked';
  if (s === 'advance paid') return 'dot-advance';
  if (s === 'paid') return 'dot-paid';
  if (s === 'cancelled') return 'dot-cancelled';
  return 'dot-default';
}

function MiniMonth({ year, month, bookingsByDate, todayKey, onSelectDay, onSelectMonth }) {
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  let monthCount = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = dateKey(year, month, d);
    monthCount += (bookingsByDate[key] || []).length;
  }

  return (
    <div className="mini-month">
      <div className="mini-month-label" onClick={() => onSelectMonth(month)}>
        {MONTH_SHORT[month]} {monthCount > 0 && <span className="mini-month-count">{monthCount}</span>}
      </div>
      <div className="mini-grid">
        {cells.map((d, idx) => {
          if (d === null) return <div key={idx} className="mini-cell empty"></div>;
          const key = dateKey(year, month, d);
          const dayBookings = bookingsByDate[key] || [];
          const isToday = key === todayKey;
          const dominant = dayBookings[0];
          return (
            <div
              key={idx}
              className={`mini-cell ${isToday ? 'mini-today' : ''} ${dayBookings.length > 0 ? statusDotClass(dominant?.status) + '-bg' : ''}`}
              onClick={() => onSelectDay(key, month)}
              title={dayBookings.length > 0 ? `${dayBookings.length} booking(s)` : ''}
            >
              {d}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CalendarPage() {
  const [bookings, setBookings] = useState([]);
  const [viewMode, setViewMode] = useState('month');
  const [viewDate, setViewDate] = useState(getISTNow());
  const [selectedDate, setSelectedDate] = useState(() => {
    const ist = getISTNow();
    return dateKey(ist.getFullYear(), ist.getMonth(), ist.getDate());
  });

  const fetchBookings = async () => {
    const res = await axios.get(BOOKINGS_URL);
    setBookings(res.data);
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const bookingsByDate = useMemo(() => {
    const map = {};
    bookings.forEach((b) => {
      if (!b.date) return;
      const key = b.date.substring(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(b);
    });
    return map;
  }, [bookings]);

  const goPrevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const goNextMonth = () => setViewDate(new Date(year, month + 1, 1));
  const goPrevYear = () => setViewDate(new Date(year - 1, month, 1));
  const goNextYear = () => setViewDate(new Date(year + 1, month, 1));
  const goToday = () => {
    const t = getISTNow();
    setViewDate(t);
    setSelectedDate(dateKey(t.getFullYear(), t.getMonth(), t.getDate()));
  };

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const istNow = getISTNow();
  const todayKey = dateKey(istNow.getFullYear(), istNow.getMonth(), istNow.getDate());

  const cells = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selectedBookings = (bookingsByDate[selectedDate] || []).slice().sort((a, b) =>
    (a.start_time || '').localeCompare(b.start_time || '')
  );

  const handleYearDaySelect = (key, m) => {
    setSelectedDate(key);
    setViewDate(new Date(year, m, 1));
    setViewMode('month');
  };

  const handleYearMonthSelect = (m) => {
    setViewDate(new Date(year, m, 1));
    setViewMode('month');
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Calendar</h1>

      <div className="calendar-layout">
        <div className="card calendar-card">
          <div className="calendar-header">
            <div className="view-toggle">
              <button className={viewMode === 'month' ? 'chip active' : 'chip'} onClick={() => setViewMode('month')}>Month</button>
              <button className={viewMode === 'year' ? 'chip active' : 'chip'} onClick={() => setViewMode('year')}>Year</button>
            </div>
            <button className="chip" onClick={goToday}>Today</button>
          </div>

          {viewMode === 'month' ? (
            <>
              <div className="calendar-header">
                <button className="btn-secondary" onClick={goPrevMonth}>‹ Prev</button>
                <div className="calendar-month-label">{MONTH_NAMES[month]} {year}</div>
                <button className="btn-secondary" onClick={goNextMonth}>Next ›</button>
              </div>

              <div className="calendar-grid calendar-grid-header">
                {DAY_NAMES.map((d) => (
                  <div key={d} className="calendar-day-name">{d}</div>
                ))}
              </div>

              <div className="calendar-grid">
                {cells.map((d, idx) => {
                  if (d === null) return <div key={idx} className="calendar-cell empty"></div>;
                  const key = dateKey(year, month, d);
                  const dayBookings = bookingsByDate[key] || [];
                  const isToday = key === todayKey;
                  const isSelected = key === selectedDate;
                  return (
                    <div
                      key={idx}
                      className={`calendar-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedDate(key)}
                    >
                      <div className="calendar-cell-date">{d}</div>
                      <div className="calendar-cell-dots">
                        {dayBookings.slice(0, 4).map((b) => (
                          <span key={b.id} className={`cal-dot ${statusDotClass(b.status)}`}></span>
                        ))}
                        {dayBookings.length > 4 && <span className="cal-more">+{dayBookings.length - 4}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="calendar-header">
                <button className="btn-secondary" onClick={goPrevYear}>‹ Prev Year</button>
                <div className="calendar-month-label">{year}</div>
                <button className="btn-secondary" onClick={goNextYear}>Next Year ›</button>
              </div>
              <div className="year-grid">
                {MONTH_NAMES.map((_, m) => (
                  <MiniMonth
                    key={m}
                    year={year}
                    month={m}
                    bookingsByDate={bookingsByDate}
                    todayKey={todayKey}
                    onSelectDay={handleYearDaySelect}
                    onSelectMonth={handleYearMonthSelect}
                  />
                ))}
              </div>
            </>
          )}

          <div className="calendar-legend">
            <span><span className="cal-dot dot-pending"></span> Pending</span>
            <span><span className="cal-dot dot-booked"></span> Booked</span>
            <span><span className="cal-dot dot-advance"></span> Advance Paid</span>
            <span><span className="cal-dot dot-paid"></span> Paid</span>
            <span><span className="cal-dot dot-cancelled"></span> Cancelled</span>
          </div>
        </div>

        <div className="card calendar-detail-card">
          <h2>{selectedDate}</h2>
          {selectedBookings.length === 0 ? (
            <div className="empty-day-msg">No bookings on this day</div>
          ) : (
            <div className="day-bookings-list">
              {selectedBookings.map((b) => (
                <div key={b.id} className="day-booking-item">
                  <div className="day-booking-time">
                    {to12Hour(b.start_time?.substring(0,5))} – {to12Hour(b.end_time?.substring(0,5))}
                  </div>
                  <div className="day-booking-main">
                    <strong>{b.team_name}</strong>
                    <span className="day-booking-sub">{b.format} · {b.ground}</span>
                  </div>
                  <span className={`status-badge status-${(b.status || '').replace(/\s/g, '').toLowerCase()}`}>
                    {b.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CalendarPage;
