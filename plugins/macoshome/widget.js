import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import Shell from 'gi://Shell';

const TIME_FMT = '%H:%M';
const DATE_FMT = '%A, %B %e';
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

/**
 * MacOSHomeWidget
 * A complete macOS Sonoma-style widget panel with frosted glass cards.
 * Features: Clock, Battery, Calendar, Music (MPRIS), Weather, System Stats.
 */
const MacOSHomeWidget = GObject.registerClass(
    class MacOSHomeWidget extends St.Bin {
        constructor(config) {
            super({
                style_class: 'macoshome-widget',
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
                reactive: true,
                track_hover: true,
            });

            this._config = config || {};
            this._lastDayCheck = -1;
            this._batteryPath = null;
            this._prevCpuIdle = 0;
            this._prevCpuTotal = 0;
            this._detectBattery();

            this._layout = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-layout',
                x_expand: true,
                y_expand: true,
            });
            this.set_child(this._layout);

            this._buildTopRow();
            this._buildMiddleRow();
            this._buildBottomRow();

            this._updateAll();
            this._startTimers();
        }

        /**
         * Detect battery path from sysfs
         */
        _detectBattery() {
            const paths = [
                '/sys/class/power_supply/BAT0',
                '/sys/class/power_supply/BAT1',
                '/sys/class/power_supply/BATT',
            ];
            for (const p of paths) {
                if (GLib.file_test(p, GLib.FileTest.IS_DIR)) {
                    this._batteryPath = p;
                    break;
                }
            }
        }

        /**
         * Create a standard frosted-glass card
         */
        _makeCard() {
            const card = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-card',
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
                x_expand: true,
                y_expand: true,
            });

            // Authentic macOS Blur Effect
            const blur = new Shell.BlurEffect({
                brightness: 1.0,
                sigma: 30,
                mode: Shell.BlurMode.BACKGROUND,
            });
            card.add_effect(blur);

            return card;
        }

        /**
         * Create a full-width card (for stats bar)
         */
        _makeCardFull() {
            const card = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-card-full',
                x_align: Clutter.ActorAlign.CENTER,
                x_expand: true,
            });

            // Authentic macOS Blur Effect
            const blur = new Shell.BlurEffect({
                brightness: 1.0,
                sigma: 30,
                mode: Shell.BlurMode.BACKGROUND,
            });
            card.add_effect(blur);

            return card;
        }

        /* ═══════════════════════════════════════════════
           ROW 1: Clock + Battery
           ═══════════════════════════════════════════════ */

        _buildTopRow() {
            const row = new St.BoxLayout({
                style_class: 'macoshome-row',
                x_align: Clutter.ActorAlign.CENTER,
                x_expand: true,
            });

            /* ── Clock Card ── */
            const clockCard = this._makeCard();
            this._timeLabel = new St.Label({
                style_class: 'macoshome-time',
                text: '--:--',
                x_align: Clutter.ActorAlign.CENTER,
            });
            this._dateLabel = new St.Label({
                style_class: 'macoshome-date',
                text: '',
                x_align: Clutter.ActorAlign.CENTER,
            });
            const timeBox = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-time-section',
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
                y_expand: true,
            });
            timeBox.add_child(this._timeLabel);
            timeBox.add_child(this._dateLabel);
            clockCard.add_child(timeBox);

            /* ── Battery Card ── */
            const batCard = this._makeCard();
            const batBox = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-battery-section',
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
                y_expand: true,
            });

            // Battery icon (changes based on level)
            this._batIcon = new St.Label({
                style_class: 'macoshome-battery-icon',
                text: this._batteryPath ? '🔋' : '🖥',
                x_align: Clutter.ActorAlign.CENTER,
            });

            this._batPct = new St.Label({
                style_class: 'macoshome-battery-pct',
                text: this._batteryPath ? '--%' : 'AC',
                x_align: Clutter.ActorAlign.CENTER,
            });

            // Horizontal gauge bar
            this._batBarBg = new St.Widget({
                style_class: 'macoshome-battery-bar-bg',
                x_align: Clutter.ActorAlign.CENTER,
                x_expand: true,
            });
            this._batBarFill = new St.Widget({
                style_class: 'macoshome-battery-bar-fill',
                y_expand: true,
            });
            this._batBarBg.add_child(this._batBarFill);

            this._batStatus = new St.Label({
                style_class: 'macoshome-battery-status',
                text: this._batteryPath ? 'Scanning…' : 'Desktop',
                x_align: Clutter.ActorAlign.CENTER,
            });

            batBox.add_child(this._batIcon);
            batBox.add_child(this._batPct);
            batBox.add_child(this._batBarBg);
            batBox.add_child(this._batStatus);
            batCard.add_child(batBox);

            row.add_child(clockCard);
            row.add_child(batCard);
            this._layout.add_child(row);
        }

        /* ═══════════════════════════════════════════════
           ROW 2: Calendar + Music
           ═══════════════════════════════════════════════ */

        _buildMiddleRow() {
            const row = new St.BoxLayout({
                style_class: 'macoshome-row',
                x_align: Clutter.ActorAlign.CENTER,
                x_expand: true,
            });

            /* ── Calendar Card ── */
            const calCard = this._makeCard();

            // Month header — uses red color like macOS Calendar app
            this._calMonth = new St.Label({
                style_class: 'macoshome-cal-month-red',
                text: '',
                x_align: Clutter.ActorAlign.CENTER,
            });
            calCard.add_child(this._calMonth);

            // Day-of-week headers (Mon–Sun)
            const dayHeader = new St.BoxLayout({
                style_class: 'macoshome-cal-header-row',
                x_align: Clutter.ActorAlign.CENTER,
            });
            for (const d of DAYS) {
                dayHeader.add_child(new St.Label({
                    text: d.charAt(0),
                    style_class: 'macoshome-cal-day-header',
                }));
            }
            calCard.add_child(dayHeader);

            // Calendar date grid
            this._calGrid = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-cal-grid',
                x_align: Clutter.ActorAlign.CENTER,
            });
            calCard.add_child(this._calGrid);

            /* ── Music / Now Playing Card ── */
            const musCard = this._makeCard();
            const musBox = new St.BoxLayout({
                vertical: true,
                style_class: 'macoshome-music-section',
                x_align: Clutter.ActorAlign.CENTER,
                y_align: Clutter.ActorAlign.CENTER,
                y_expand: true,
            });

            this._musIcon = new St.Label({
                style_class: 'macoshome-music-icon',
                text: '♫',
                x_align: Clutter.ActorAlign.CENTER,
            });
            this._musTitle = new St.Label({
                style_class: 'macoshome-music-title',
                text: 'Not Playing',
                x_align: Clutter.ActorAlign.CENTER,
            });
            this._musArtist = new St.Label({
                style_class: 'macoshome-music-artist',
                text: 'Open a media app',
                x_align: Clutter.ActorAlign.CENTER,
            });

            // Playback control hints
            this._musControls = new St.BoxLayout({
                style_class: 'macoshome-music-controls',
                x_align: Clutter.ActorAlign.CENTER,
            });
            const btnPrev = new St.Label({ style_class: 'macoshome-music-btn', text: '⏮' });
            const btnPlay = new St.Label({ style_class: 'macoshome-music-btn', text: '▶' });
            const btnNext = new St.Label({ style_class: 'macoshome-music-btn', text: '⏭' });
            this._musPlayBtn = btnPlay;
            this._musControls.add_child(btnPrev);
            this._musControls.add_child(btnPlay);
            this._musControls.add_child(btnNext);

            musBox.add_child(this._musIcon);
            musBox.add_child(this._musTitle);
            musBox.add_child(this._musArtist);
            musBox.add_child(this._musControls);
            musCard.add_child(musBox);

            row.add_child(calCard);
            row.add_child(musCard);
            this._layout.add_child(row);
        }

        /* ═══════════════════════════════════════════════
           ROW 3: System Stats Bar
           ═══════════════════════════════════════════════ */

        _buildBottomRow() {
            const card = this._makeCardFull();

            const row = new St.BoxLayout({
                style_class: 'macoshome-stats-row',
                x_align: Clutter.ActorAlign.CENTER,
                x_expand: true,
            });

            // Helper to create a stat item
            const makeStat = (iconText, valueDefault, labelText) => {
                const box = new St.BoxLayout({
                    vertical: true,
                    style_class: 'macoshome-stats-item',
                    x_align: Clutter.ActorAlign.CENTER,
                    x_expand: true,
                });
                const icon = new St.Label({
                    style_class: 'macoshome-stats-icon',
                    text: iconText,
                    x_align: Clutter.ActorAlign.CENTER,
                });
                const val = new St.Label({
                    style_class: 'macoshome-stats-value',
                    text: valueDefault,
                    x_align: Clutter.ActorAlign.CENTER,
                });
                const label = new St.Label({
                    style_class: 'macoshome-stats-label',
                    text: labelText,
                    x_align: Clutter.ActorAlign.CENTER,
                });
                box.add_child(icon);
                box.add_child(val);
                box.add_child(label);
                return { box, val };
            };

            // Helper to make a vertical divider
            const makeDivider = () => {
                return new St.Widget({
                    style_class: 'macoshome-stats-divider',
                    y_align: Clutter.ActorAlign.CENTER,
                });
            };

            const mem = makeStat('MEM', '--', 'Memory');
            const cpu = makeStat('CPU', '--', 'Load');
            const upt = makeStat('UP', '--', 'Uptime');

            this._memVal = mem.val;
            this._cpuVal = cpu.val;
            this._uptVal = upt.val;

            row.add_child(mem.box);
            row.add_child(makeDivider());
            row.add_child(cpu.box);
            row.add_child(makeDivider());
            row.add_child(upt.box);

            card.add_child(row);
            this._layout.add_child(card);
        }

        /* ═══════════════════════════════════════════════
           TIMERS
           ═══════════════════════════════════════════════ */

        _startTimers() {
            // Clock tick — every second
            this._tickId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
                this._updateClock();
                return GLib.SOURCE_CONTINUE;
            });
            // Slow tick — battery, stats, music — every 10s
            this._slowId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 10, () => {
                this._updateBattery();
                this._updateStats();
                this._updateMusic();
                return GLib.SOURCE_CONTINUE;
            });
        }

        /* ═══════════════════════════════════════════════
           UPDATE FUNCTIONS
           ═══════════════════════════════════════════════ */

        _updateAll() {
            this._updateClock();
            this._updateCalendar();
            this._updateBattery();
            this._updateStats();
            this._updateMusic();
        }

        /**
         * Update clock display
         */
        _updateClock() {
            const now = GLib.DateTime.new_now_local();
            this._timeLabel.text = now.format(this._config.timeFormat || TIME_FMT);
            this._dateLabel.text = now.format(this._config.dateFormat || DATE_FMT);

            const dom = now.get_day_of_month();
            if (dom !== this._lastDayCheck) {
                this._lastDayCheck = dom;
                this._updateCalendar();
            }
        }

        /**
         * Render the calendar grid with macOS-style red today circle
         */
        _updateCalendar() {
            const now = new Date();
            const yr = now.getFullYear();
            const mo = now.getMonth();
            const today = now.getDate();

            this._calMonth.text = `${MONTHS[mo]} ${yr}`;

            // Clear existing grid
            let child = this._calGrid.get_first_child();
            while (child) {
                const n = child.get_next_sibling();
                this._calGrid.remove_child(child);
                child = n;
            }

            // Monday-based offset (ISO weeks)
            const offset = (new Date(yr, mo, 1).getDay() + 6) % 7;
            const daysInMonth = new Date(yr, mo + 1, 0).getDate();

            let counter = 1;
            let weekRow = new St.BoxLayout({ style_class: 'macoshome-cal-week' });

            // Leading empty cells
            for (let i = 0; i < offset; i++) {
                weekRow.add_child(new St.Label({
                    text: '',
                    style_class: 'macoshome-cal-day-empty',
                }));
            }

            while (counter <= daysInMonth) {
                const isToday = counter === today;
                weekRow.add_child(new St.Label({
                    text: String(counter),
                    style_class: isToday ? 'macoshome-cal-day-today' : 'macoshome-cal-day',
                }));
                counter++;

                if (weekRow.get_children().length === 7) {
                    this._calGrid.add_child(weekRow);
                    weekRow = new St.BoxLayout({ style_class: 'macoshome-cal-week' });
                }
            }

            // Trailing empty cells
            if (weekRow.get_children().length > 0) {
                const remaining = 7 - weekRow.get_children().length;
                for (let i = 0; i < remaining; i++) {
                    weekRow.add_child(new St.Label({
                        text: '',
                        style_class: 'macoshome-cal-day-empty',
                    }));
                }
                this._calGrid.add_child(weekRow);
            }
        }

        /**
         * Update battery display with color-coded gauge
         */
        _updateBattery() {
            if (!this._batteryPath) return;
            try {
                const read = (name) => {
                    const [ok, bytes] = GLib.file_get_contents(`${this._batteryPath}/${name}`);
                    return ok ? new TextDecoder().decode(bytes).trim() : null;
                };
                const cap = read('capacity');
                const status = read('status');
                const pct = cap ? parseInt(cap, 10) : null;

                if (pct !== null) {
                    // Color gradient: green (>50) → yellow (20-50) → red (<20)
                    let color;
                    if (pct > 50) {
                        color = '#34C759'; // macOS green
                    } else if (pct > 20) {
                        color = '#FFD60A'; // macOS yellow
                    } else {
                        color = '#FF3B30'; // macOS red
                    }

                    // Clamp bar width to max 120px
                    const barWidth = Math.round((pct / 100) * 120);
                    this._batBarFill.set_style(
                        `background-color: ${color}; min-width: ${barWidth}px;`
                    );

                    if (status === 'Charging') {
                        this._batPct.text = `⚡ ${pct}%`;
                        this._batIcon.text = '🔌';
                    } else if (pct >= 100) {
                        this._batPct.text = 'Full';
                        this._batIcon.text = '🔋';
                    } else {
                        this._batPct.text = `${pct}%`;
                        // Icon based on level
                        if (pct > 75) this._batIcon.text = '🔋';
                        else if (pct > 25) this._batIcon.text = '🔋';
                        else this._batIcon.text = '🪫';
                    }
                }
                this._batStatus.text = status || 'Unknown';
            } catch (_e) {
                /* gracefully ignore */
            }
        }

        /**
         * Update system statistics: Memory, CPU, Uptime
         */
        _updateStats() {
            // Memory from /proc/meminfo
            try {
                const [ok, b] = GLib.file_get_contents('/proc/meminfo');
                if (ok) {
                    const c = new TextDecoder().decode(b);
                    const mt = parseInt(c.match(/MemTotal:\s+(\d+)/)?.[1] || '0', 10);
                    const ma = parseInt(c.match(/MemAvailable:\s+(\d+)/)?.[1] || '0', 10);
                    if (mt) {
                        const usedGb = (mt - ma) / 1024 / 1024;
                        const totalGb = mt / 1024 / 1024;
                        this._memVal.text = `${usedGb.toFixed(1)}/${totalGb.toFixed(0)}G`;
                    }
                }
            } catch (_e) { /* pass */ }

            // CPU usage from /proc/stat (delta between reads)
            try {
                const [ok, b] = GLib.file_get_contents('/proc/stat');
                if (ok) {
                    const line = new TextDecoder().decode(b).split('\n')[0];
                    const parts = line.split(/\s+/).slice(1).map(Number);
                    const idle = parts[3] + (parts[4] || 0);
                    const total = parts.reduce((a, b) => a + b, 0);

                    if (this._prevCpuTotal > 0) {
                        const dTotal = total - this._prevCpuTotal;
                        const dIdle = idle - this._prevCpuIdle;
                        const usage = dTotal > 0 ? Math.round(((dTotal - dIdle) / dTotal) * 100) : 0;
                        this._cpuVal.text = `${usage}%`;
                    }
                    this._prevCpuIdle = idle;
                    this._prevCpuTotal = total;
                }
            } catch (_e) {
                // Fallback to load average
                try {
                    const [ok, b] = GLib.file_get_contents('/proc/loadavg');
                    if (ok) {
                        this._cpuVal.text = new TextDecoder().decode(b).split(' ')[0];
                    }
                } catch (_e2) { /* pass */ }
            }

            // Uptime from /proc/uptime
            try {
                const [ok, b] = GLib.file_get_contents('/proc/uptime');
                if (ok) {
                    const sec = parseFloat(new TextDecoder().decode(b).split(' ')[0]);
                    const d = Math.floor(sec / 86400);
                    const h = Math.floor((sec % 86400) / 3600);
                    const m = Math.floor((sec % 3600) / 60);
                    if (d > 0) {
                        this._uptVal.text = `${d}d ${h}h`;
                    } else if (h > 0) {
                        this._uptVal.text = `${h}h ${m}m`;
                    } else {
                        this._uptVal.text = `${m}m`;
                    }
                }
            } catch (_e) { /* pass */ }
        }

        /**
         * Update music/now-playing via playerctl (MPRIS)
         * Falls back gracefully if playerctl is not installed
         */
        _updateMusic() {
            try {
                // Try playerctl for MPRIS media info
                const [okStatus, outStatus] = GLib.spawn_command_line_sync('playerctl status');
                if (okStatus) {
                    const status = new TextDecoder().decode(outStatus).trim();

                    if (status === 'Playing' || status === 'Paused') {
                        // Get title
                        const [okTitle, outTitle] = GLib.spawn_command_line_sync(
                            'playerctl metadata --format "{{title}}"'
                        );
                        const title = okTitle
                            ? new TextDecoder().decode(outTitle).trim()
                            : 'Unknown Track';

                        // Get artist
                        const [okArtist, outArtist] = GLib.spawn_command_line_sync(
                            'playerctl metadata --format "{{artist}}"'
                        );
                        const artist = okArtist
                            ? new TextDecoder().decode(outArtist).trim()
                            : 'Unknown Artist';

                        this._musTitle.text = title || 'Unknown Track';
                        this._musArtist.text = artist || 'Unknown Artist';
                        this._musPlayBtn.text = status === 'Playing' ? '⏸' : '▶';
                        this._musIcon.text = '♫';
                        return;
                    }
                }
            } catch (_e) {
                /* playerctl not installed or no player — fall through */
            }

            // Default state
            this._musTitle.text = 'Not Playing';
            this._musArtist.text = 'Open a media app';
            this._musPlayBtn.text = '▶';
            this._musIcon.text = '♫';
        }

        /**
         * Clean up timers on destroy
         */
        destroy() {
            if (this._tickId) {
                GLib.source_remove(this._tickId);
                this._tickId = null;
            }
            if (this._slowId) {
                GLib.source_remove(this._slowId);
                this._slowId = null;
            }
            super.destroy();
        }
    },
);

export default {
    createWidget: (config) => new MacOSHomeWidget(config),
};
