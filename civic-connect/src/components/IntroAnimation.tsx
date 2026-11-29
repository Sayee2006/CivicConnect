import { useEffect, useState } from "react";

interface IntroAnimationProps {
  onComplete: () => void;
}

export default function IntroAnimation({
  onComplete,
}: IntroAnimationProps) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const timers = [
      // Start
      setTimeout(() => setPhase(1), 300),

      // Waves begin entering
      setTimeout(() => setPhase(2), 900),

      // Waves reach center
      setTimeout(() => setPhase(3), 2200),

      // Logo appears
      setTimeout(() => setPhase(4), 3500),

      // Final message
      setTimeout(() => setPhase(5), 4600),

      // Exit
      setTimeout(() => setPhase(6), 6000),

      // Show login
      setTimeout(() => onComplete(), 6800),
    ];

    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] overflow-hidden bg-[#f7f8e9] transition-all duration-[900ms] ${
        phase >= 6
          ? "pointer-events-none scale-[1.04] opacity-0"
          : "opacity-100"
      }`}
    >
      {/* =====================================================
          BACKGROUND
      ====================================================== */}

      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,#ffffff_0%,#f7f8e9_58%,#edf2e5_100%)]" />

      {/* Soft center glow */}

      <div
        className={`absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/50 blur-[100px] transition-all duration-[2000ms] ${
          phase >= 3 ? "scale-125 opacity-100" : "scale-75 opacity-40"
        }`}
      />

      {/* =====================================================
          DECORATIVE LEAVES
      ====================================================== */}

      <div
        className={`absolute left-[6%] top-[17%] text-5xl transition-all duration-[1400ms] ${
          phase >= 2
            ? "translate-y-0 rotate-0 opacity-25"
            : "-translate-y-24 -rotate-45 opacity-0"
        }`}
      >
        🍃
      </div>

      <div
        className={`absolute right-[6%] top-[22%] text-5xl transition-all duration-[1400ms] ${
          phase >= 2
            ? "translate-y-0 rotate-0 opacity-20"
            : "translate-y-24 rotate-45 opacity-0"
        }`}
      >
        🌿
      </div>

      <div
        className={`absolute bottom-[15%] left-[10%] text-4xl transition-all duration-[1600ms] ${
          phase >= 3
            ? "translate-y-0 opacity-20"
            : "translate-y-16 opacity-0"
        }`}
      >
        🍃
      </div>

      <div
        className={`absolute bottom-[18%] right-[9%] text-4xl transition-all duration-[1600ms] ${
          phase >= 3
            ? "translate-y-0 opacity-20"
            : "translate-y-16 opacity-0"
        }`}
      >
        🍃
      </div>

      {/* =====================================================
          MAIN ANIMATION
      ====================================================== */}

      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center">

        {/* =================================================
            FLAG WAVES
        ================================================== */}

        <div
          className={`relative h-[240px] w-full max-w-[1100px] transition-transform duration-[1200ms] ${
            phase >= 3 ? "scale-[0.92]" : "scale-100"
          }`}
        >

          <svg
            viewBox="0 0 1400 400"
            className="absolute inset-0 h-full w-full overflow-visible"
            preserveAspectRatio="none"
          >

            <defs>

              {/* =================================================
                  FABRIC DISPLACEMENT
              ================================================== */}

              <filter
                id="clothWave"
                x="-20%"
                y="-40%"
                width="140%"
                height="180%"
              >

                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.012 0.035"
                  numOctaves="2"
                  seed="8"
                  result="noise"
                >

                  <animate
                    attributeName="baseFrequency"
                    values="0.012 0.035;0.018 0.045;0.012 0.035"
                    dur="3s"
                    repeatCount="indefinite"
                  />

                </feTurbulence>

                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise"
                  scale="18"
                  xChannelSelector="R"
                  yChannelSelector="G"
                >

                  <animate
                    attributeName="scale"
                    values="10;24;10"
                    dur="2.8s"
                    repeatCount="indefinite"
                  />

                </feDisplacementMap>

              </filter>

              {/* =================================================
                  SECONDARY FABRIC DISPLACEMENT
              ================================================== */}

              <filter
                id="clothWaveStrong"
                x="-20%"
                y="-50%"
                width="140%"
                height="200%"
              >

                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.008 0.028"
                  numOctaves="3"
                  seed="14"
                  result="noise2"
                >

                  <animate
                    attributeName="baseFrequency"
                    values="0.008 0.028;0.014 0.04;0.008 0.028"
                    dur="3.6s"
                    repeatCount="indefinite"
                  />

                </feTurbulence>

                <feDisplacementMap
                  in="SourceGraphic"
                  in2="noise2"
                  scale="24"
                  xChannelSelector="R"
                  yChannelSelector="G"
                >

                  <animate
                    attributeName="scale"
                    values="12;30;12"
                    dur="3.2s"
                    repeatCount="indefinite"
                  />

                </feDisplacementMap>

              </filter>

              {/* =================================================
                  COLORS
              ================================================== */}

              <linearGradient
                id="saffronFabric"
                x1="0"
                y1="0"
                x2="1"
                y2="1"
              >
                <stop offset="0%" stopColor="#ffb35b" />
                <stop offset="25%" stopColor="#ff9933" />
                <stop offset="55%" stopColor="#f58b20" />
                <stop offset="80%" stopColor="#ff9f3d" />
                <stop offset="100%" stopColor="#ed7e12" />
              </linearGradient>

              <linearGradient
                id="whiteFabric"
                x1="0"
                y1="0"
                x2="1"
                y2="1"
              >
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#fdfdf9" />
                <stop offset="75%" stopColor="#eeeeea" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>

              <linearGradient
                id="greenFabric"
                x1="0"
                y1="0"
                x2="1"
                y2="1"
              >
                <stop offset="0%" stopColor="#45aa3e" />
                <stop offset="35%" stopColor="#138808" />
                <stop offset="65%" stopColor="#087306" />
                <stop offset="100%" stopColor="#299927" />
              </linearGradient>

              {/* =================================================
                  FABRIC LIGHT
              ================================================== */}

              <linearGradient
                id="fabricLight"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="white"
                  stopOpacity="0.30"
                />

                <stop
                  offset="40%"
                  stopColor="white"
                  stopOpacity="0"
                />

                <stop
                  offset="70%"
                  stopColor="black"
                  stopOpacity="0.08"
                />

                <stop
                  offset="100%"
                  stopColor="white"
                  stopOpacity="0.15"
                />
              </linearGradient>

              {/* =================================================
                  SHADOW
              ================================================== */}

              <filter
                id="softShadow"
                x="-20%"
                y="-50%"
                width="140%"
                height="200%"
              >
                <feGaussianBlur
                  in="SourceAlpha"
                  stdDeviation="6"
                />

                <feOffset
                  dy="8"
                  dx="0"
                />

                <feComponentTransfer>
                  <feFuncA
                    type="linear"
                    slope="0.15"
                  />
                </feComponentTransfer>

                <feMerge>
                  <feMergeNode />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>

              </filter>

            </defs>

            {/* =================================================
                LEFT HALF
                50% COMES FROM LEFT
            ================================================== */}

            <g
              className={`transition-all duration-[1800ms] ease-[cubic-bezier(.16,1,.3,1)] ${
                phase >= 1
                  ? "translate-x-0 opacity-100"
                  : "-translate-x-[52%] opacity-0"
              }`}
            >

              {/* SAFFRON LEFT */}

              <path
                d="
                  M -100 85
                  C 30 20, 150 25, 270 82
                  C 360 125, 430 125, 550 78
                  C 610 55, 650 55, 710 70
                  L 710 120
                  C 640 100, 585 105, 520 132
                  C 405 180, 320 170, 230 125
                  C 120 70, 20 70, -100 135
                  Z
                "
                fill="url(#saffronFabric)"
                filter="url(#clothWaveStrong)"
              />

              {/* WHITE LEFT */}

              <path
                d="
                  M -100 145
                  C 30 90, 150 92, 270 140
                  C 360 178, 430 180, 550 138
                  C 610 118, 650 120, 710 135
                  L 710 185
                  C 640 165, 585 170, 520 192
                  C 405 235, 320 230, 230 185
                  C 120 135, 20 132, -100 195
                  Z
                "
                fill="url(#whiteFabric)"
                filter="url(#clothWave)"
              />

              {/* GREEN LEFT */}

              <path
                d="
                  M -100 205
                  C 30 155, 150 158, 270 202
                  C 360 238, 430 240, 550 200
                  C 610 180, 650 182, 710 195
                  L 710 250
                  C 640 230, 585 235, 520 258
                  C 405 300, 320 292, 230 250
                  C 120 202, 20 198, -100 258
                  Z
                "
                fill="url(#greenFabric)"
                filter="url(#clothWaveStrong)"
              />

            </g>

            {/* =================================================
                RIGHT HALF
                50% COMES FROM RIGHT
            ================================================== */}

            <g
              className={`transition-all duration-[1800ms] ease-[cubic-bezier(.16,1,.3,1)] ${
                phase >= 1
                  ? "translate-x-0 opacity-100"
                  : "translate-x-[52%] opacity-0"
              }`}
            >

              {/* SAFFRON RIGHT */}

              <path
                d="
                  M 690 70
                  C 750 55, 790 55, 850 78
                  C 970 125, 1040 125, 1130 82
                  C 1250 25, 1370 20, 1500 85
                  L 1500 135
                  C 1380 70, 1280 70, 1170 125
                  C 1080 170, 995 180, 880 132
                  C 815 105, 760 100, 690 120
                  Z
                "
                fill="url(#saffronFabric)"
                filter="url(#clothWaveStrong)"
              />

              {/* WHITE RIGHT */}

              <path
                d="
                  M 690 135
                  C 750 120, 790 118, 850 138
                  C 970 180, 1040 178, 1130 140
                  C 1250 92, 1370 90, 1500 145
                  L 1500 195
                  C 1380 132, 1280 135, 1170 185
                  C 1080 230, 995 235, 880 192
                  C 815 170, 760 165, 690 185
                  Z
                "
                fill="url(#whiteFabric)"
                filter="url(#clothWave)"
              />

              {/* GREEN RIGHT */}

              <path
                d="
                  M 690 195
                  C 750 182, 790 180, 850 200
                  C 970 240, 1040 238, 1130 202
                  C 1250 158, 1370 155, 1500 205
                  L 1500 258
                  C 1380 198, 1280 202, 1170 250
                  C 1080 292, 995 300, 880 258
                  C 815 235, 760 230, 690 250
                  Z
                "
                fill="url(#greenFabric)"
                filter="url(#clothWaveStrong)"
              />

            </g>

            {/* =================================================
                FINAL CONNECTED FLAG
            ================================================== */}

            <g
              className={`transition-all duration-[1400ms] ease-out ${
                phase >= 3
                  ? "scale-x-100 opacity-100"
                  : "scale-x-0 opacity-0"
              }`}
              style={{
                transformOrigin: "700px 170px",
              }}
            >

              {/* FINAL SAFFRON */}

              <path
                d="
                  M 60 75
                  C 180 25, 285 30, 400 78
                  C 500 120, 600 125, 700 78
                  C 800 125, 900 120, 1000 78
                  C 1115 30, 1220 25, 1340 75
                  L 1340 125
                  C 1220 75, 1115 82, 1000 130
                  C 900 172, 800 170, 700 125
                  C 600 170, 500 172, 400 130
                  C 285 82, 180 75, 60 125
                  Z
                "
                fill="url(#saffronFabric)"
                filter="url(#clothWaveStrong)"
              />

              {/* FINAL WHITE */}

              <path
                d="
                  M 60 135
                  C 180 90, 285 95, 400 138
                  C 500 178, 600 182, 700 138
                  C 800 182, 900 178, 1000 138
                  C 1115 95, 1220 90, 1340 135
                  L 1340 185
                  C 1220 135, 1115 140, 1000 190
                  C 900 230, 800 230, 700 188
                  C 600 230, 500 230, 400 190
                  C 285 140, 180 135, 60 185
                  Z
                "
                fill="url(#whiteFabric)"
                filter="url(#clothWave)"
              />

              {/* FINAL GREEN */}

              <path
                d="
                  M 60 195
                  C 180 155, 285 158, 400 200
                  C 500 240, 600 242, 700 198
                  C 800 242, 900 240, 1000 200
                  C 1115 158, 1220 155, 1340 195
                  L 1340 250
                  C 1220 200, 1115 205, 1000 250
                  C 900 292, 800 292, 700 248
                  C 600 292, 500 292, 400 250
                  C 285 205, 180 200, 60 250
                  Z
                "
                fill="url(#greenFabric)"
                filter="url(#clothWaveStrong)"
              />

              {/* Overall fabric highlight */}

              <path
                d="
                  M 60 75
                  C 180 25, 285 30, 400 78
                  C 500 120, 600 125, 700 78
                  C 800 125, 900 120, 1000 78
                  C 1115 30, 1220 25, 1340 75
                  L 1340 250
                  C 1220 200, 1115 205, 1000 250
                  C 900 292, 800 292, 700 248
                  C 600 292, 500 292, 400 250
                  C 285 205, 180 200, 60 250
                  Z
                "
                fill="url(#fabricLight)"
              />

            </g>

          </svg>

          {/* =================================================
              ASHOKA CHAKRA
          ================================================== */}

          <div
            className={`absolute left-1/2 top-1/2 flex h-[62px] w-[62px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#000080] bg-white shadow-[0_6px_25px_rgba(0,0,80,0.15)] transition-all duration-[1000ms] ${
              phase >= 3
                ? "scale-100 opacity-100"
                : "scale-0 opacity-0"
            }`}
          >

            <div className="relative flex h-[46px] w-[46px] items-center justify-center rounded-full border-2 border-[#000080]">

              {/* Chakra spokes */}

              {Array.from({ length: 12 }).map((_, index) => (
                <span
                  key={index}
                  className="absolute left-1/2 top-1/2 h-[19px] w-[1.5px] origin-bottom bg-[#000080]"
                  style={{
                    transform: `translate(-50%, -100%) rotate(${
                      index * 30
                    }deg)`,
                  }}
                />
              ))}

              <span className="h-[7px] w-[7px] rounded-full bg-[#000080]" />

            </div>

          </div>

        </div>

        {/* =================================================
            CIVICCONNECT LOGO
        ================================================== */}

        <div
          className={`mt-1 flex flex-col items-center text-center transition-all duration-[1100ms] ease-out ${
            phase >= 4
              ? "translate-y-0 scale-100 opacity-100"
              : "translate-y-8 scale-90 opacity-0"
          }`}
        >

          {/* YOUR LOGO */}

          <img
            src="/civicconnect-logo.png"
            alt="CivicConnect"
            className="h-[65px] w-[65px] object-contain drop-shadow-sm"
          />

          {/* NAME */}

          <h1 className="mt-1 font-['Playfair_Display'] text-4xl font-bold tracking-tight text-[#45697b] sm:text-5xl">
            Civic
            <span className="text-[#6e927e]">
              Connect
            </span>
          </h1>

          {/* TAGLINE */}

          <p className="mt-2 text-[11px] font-semibold tracking-[0.18em] text-[#78939d] sm:text-xs">
            CONNECTING CITIZENS WITH THEIR CITY
          </p>

        </div>

        {/* =================================================
            FINAL MESSAGE
        ================================================== */}

        <div
          className={`mt-5 text-center transition-all duration-[1000ms] ${
            phase >= 5
              ? "translate-y-0 opacity-100"
              : "translate-y-5 opacity-0"
          }`}
        >

          <p className="font-['Playfair_Display'] text-xl italic text-[#668a81]">
            For a Better Tomorrow
          </p>

          <div className="mx-auto mt-3 flex h-[3px] w-[72px] overflow-hidden rounded-full">
            <div className="w-1/3 bg-[#FF9933]" />
            <div className="w-1/3 bg-white" />
            <div className="w-1/3 bg-[#138808]" />
          </div>

        </div>

      </div>
    </div>
  );
}