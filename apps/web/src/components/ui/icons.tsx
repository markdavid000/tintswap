import { cn } from "cn";

interface IconProps {
  className?: string;
}

export function SettingsIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <circle cx="12" cy="12" r="3" />
        <path
          d="M12.0005 2C12.9324 2 13.3983 2 13.7658 2.15224C14.2559 2.35523 14.6452 2.74458 14.8482 3.23463C14.9409 3.45833 14.9772 3.71848 14.9914 4.09794C15.0122 4.65566 15.2982 5.17191 15.7816 5.45096C16.2649 5.73002 16.855 5.71959 17.3484 5.4588C17.6841 5.28136 17.9276 5.18269 18.1676 5.15109C18.6935 5.08185 19.2254 5.22436 19.6462 5.54727C19.9618 5.78945 20.1948 6.19297 20.6607 7C21.1267 7.80703 21.3596 8.21055 21.4116 8.60497C21.4808 9.13087 21.3383 9.66273 21.0154 10.0835C20.868 10.2757 20.6608 10.4371 20.3392 10.6392C19.8667 10.9361 19.5626 11.4418 19.5626 11.9999C19.5626 12.558 19.8666 13.0639 20.3392 13.3608C20.6607 13.5628 20.8679 13.7243 21.0153 13.9164C21.3382 14.3372 21.4807 14.8691 21.4115 15.395C21.3595 15.7894 21.1266 16.1929 20.6606 16.9999C20.1947 17.807 19.9617 18.2105 19.6461 18.4527C19.2253 18.7756 18.6934 18.9181 18.1675 18.8488C17.9275 18.8172 17.6841 18.7186 17.3484 18.5412C16.8549 18.2804 16.2648 18.2699 15.7815 18.549C15.2982 18.8281 15.0122 19.3443 14.9914 19.902C14.9772 20.2815 14.9409 20.5417 14.8482 20.7654C14.6452 21.2554 14.2559 21.6448 13.7658 21.8478C13.3983 22 12.9324 22 12.0005 22C11.0686 22 10.6027 22 10.2351 21.8478C9.74505 21.6448 9.35571 21.2554 9.15272 20.7654C9.06006 20.5417 9.0238 20.2815 9.0096 19.9021C8.98874 19.3443 8.70273 18.8281 8.21939 18.549C7.73605 18.27 7.14596 18.2804 6.65253 18.5412C6.31681 18.7186 6.07338 18.8173 5.83333 18.8489C5.30743 18.9181 4.77557 18.7756 4.35475 18.4527C4.03913 18.2106 3.80616 17.807 3.34022 17C2.87428 16.193 2.64131 15.7894 2.58938 15.395C2.52015 14.8691 2.66266 14.3373 2.98557 13.9165C3.13297 13.7244 3.34013 13.5629 3.66167 13.3608C4.13424 13.0639 4.43832 12.5581 4.43835 12C4.43838 11.4419 4.13429 10.936 3.66167 10.639C3.34019 10.437 3.13305 10.2756 2.98566 10.0835C2.66276 9.66266 2.52025 9.1308 2.58948 8.60491C2.64141 8.21048 2.87438 7.80697 3.34032 6.99993C3.80626 6.1929 4.03923 5.78938 4.35485 5.5472C4.77567 5.22429 5.30753 5.08178 5.83342 5.15102C6.07349 5.18262 6.31693 5.2813 6.65268 5.45876C7.14608 5.71954 7.73612 5.72996 8.21943 5.45093C8.70274 5.17189 8.98875 4.65568 9.0096 4.09799C9.02379 3.7185 9.06005 3.45834 9.15272 3.23463C9.35571 2.74458 9.74505 2.35523 10.2351 2.15224C10.6027 2 11.0686 2 12.0005 2Z"
          className="icon-tone"
        />
      </g>
    </svg>
  );
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="M19 9L12 15L5 9" className="icon-tone" />
        <path d="M8.5 12L12 15L19 9" />
      </g>
    </svg>
  );
}

export function ArrowDownIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="M12 4V20" className="icon-tone" />
        <path d="M18 14L12 20L6 14" />
      </g>
    </svg>
  );
}

export function ArrowRightUpIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="M7 17L17 7" className="icon-tone" />
        <path d="M9 7H17V15" />
      </g>
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <defs>
        <mask id="SVGcfiNQVot">
          <g fill="none" strokeWidth="1.5">
            <circle cx="11.5" cy="11.5" r="9.5" stroke="gray" />
            <path stroke="#fff" strokeLinecap="round" d="M18.5 18.5L22 22" />
          </g>
        </mask>
      </defs>
      <path fill="currentColor" d="M0 0h24v24H0z" mask="url(#SVGcfiNQVot)" />
    </svg>
  );
}

export function CopyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path d="M12 22H15C17.8284 22 19.2426 22 20.1213 21.1213C21 20.2426 21 18.8284 21 16V11C21 8.17157 21 6.75736 20.1213 5.87868C19.2426 5 17.8284 5 15 5H12C9.17157 5 7.75736 5 6.87868 5.87868C6 6.75736 6 8.17157 6 11V16C6 18.8284 6 20.2426 6.87868 21.1213C7.75736 22 9.17157 22 12 22Z" />
        <path
          d="M6 19C4.34315 19 3 17.6569 3 16V10C3 6.22876 3 4.34315 4.17157 3.17157C5.34315 2 7.22876 2 11 2H15C16.6569 2 18 3.34315 18 5"
          className="icon-tone"
        />
      </g>
    </svg>
  );
}

export function InfoCircleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <path
        fill="currentColor"
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        className="icon-tone"
      />
      <path
        fill="currentColor"
        d="M12 17.75C12.4142 17.75 12.75 17.4142 12.75 17V11C12.75 10.5858 12.4142 10.25 12 10.25C11.5858 10.25 11.25 10.5858 11.25 11V17C11.25 17.4142 11.5858 17.75 12 17.75Z"
      />
      <path
        fill="currentColor"
        d="M12 7C12.5523 7 13 7.44771 13 8C13 8.55229 12.5523 9 12 9C11.4477 9 11 8.55229 11 8C11 7.44771 11.4477 7 12 7Z"
      />
    </svg>
  );
}

export function DangerCircleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <path
        fill="currentColor"
        d="M22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22C17.5228 22 22 17.5228 22 12Z"
        className="icon-tone"
      />
      <path
        fill="currentColor"
        d="M12 6.25C12.4142 6.25 12.75 6.58579 12.75 7V13C12.75 13.4142 12.4142 13.75 12 13.75C11.5858 13.75 11.25 13.4142 11.25 13V7C11.25 6.58579 11.5858 6.25 12 6.25Z"
      />
      <path
        fill="currentColor"
        d="M12 17C12.5523 17 13 16.5523 13 16C13 15.4477 12.5523 15 12 15C11.4477 15 11 15.4477 11 16C11 16.5523 11.4477 17 12 17Z"
      />
    </svg>
  );
}

export function RefreshCircleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <circle cx="12" cy="12" r="10" fill="currentColor" className="icon-tone" />
      <path
        fill="currentColor"
        d="M16.6483 10.6963C16.8521 10.7044 17.0441 10.7948 17.1796 10.9473L18.5605 12.502C18.8356 12.8116 18.8076 13.2854 18.498 13.5605C18.1883 13.8356 17.7145 13.8077 17.4394 13.498L17.2821 13.3213C16.8283 15.8445 14.6014 17.751 11.9345 17.751C10.3633 17.7509 8.94529 17.0895 7.95303 16.0322C7.66958 15.7302 7.68423 15.2551 7.98623 14.9717C8.28827 14.6882 8.76332 14.7038 9.04678 15.0059C9.76531 15.7714 10.7918 16.2509 11.9345 16.251C13.7811 16.251 15.3202 14.9995 15.7489 13.3203L15.5194 13.541C15.2207 13.8279 14.7458 13.8183 14.4589 13.5195C14.172 13.2208 14.1816 12.7459 14.4804 12.459L16.0995 10.9043L16.1571 10.8545C16.2964 10.7457 16.4702 10.6892 16.6483 10.6963Z"
      />
      <path
        fill="currentColor"
        d="M12.0439 6.25C13.6212 6.25007 15.0435 6.92052 16.0331 7.99023C16.3144 8.2943 16.2952 8.7695 15.9911 9.05078C15.6871 9.33171 15.2128 9.31351 14.9315 9.00977C14.2153 8.23556 13.1879 7.75007 12.0439 7.75C10.2064 7.75 8.67087 9.00129 8.24502 10.6836L8.48037 10.459C8.77922 10.1725 9.25421 10.1819 9.54092 10.4805C9.82745 10.7793 9.81801 11.2543 9.51944 11.541L7.89639 13.0967C7.74909 13.2379 7.55047 13.313 7.34659 13.3047C7.14286 13.2963 6.95153 13.2054 6.81631 13.0527L5.43838 11.4971C5.16387 11.187 5.19278 10.7131 5.50283 10.4385C5.81293 10.164 6.28685 10.1929 6.56143 10.5029L6.71377 10.6748C7.16785 8.15565 9.38519 6.25 12.0439 6.25Z"
      />
    </svg>
  );
}

export function PowerIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path d="M12 2V6" className="icon-tone" />
        <path d="M8.5 3.70605C5.26806 5.07157 3 8.27099 3 12.0001C3 16.9707 7.02944 21.0001 12 21.0001C16.9706 21.0001 21 16.9707 21 12.0001C21 8.27099 18.7319 5.07157 15.5 3.70605" />
      </g>
    </svg>
  );
}

export function SwitchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="M20 10L4 10L9.5 4" />
        <path d="M4 14L20 14L14.5 20" className="icon-tone" />
      </g>
    </svg>
  );
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="M20 12H4" className="icon-tone" />
        <path d="M10 6L4 12L10 18" />
      </g>
    </svg>
  );
}

export function SunIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <circle cx="12" cy="12" r="5" />
        <path d="M12 2V4" />
        <path d="M12 20V22" />
        <path d="M4 12L2 12" />
        <path d="M22 12L20 12" />
        <path d="M19.7773 4.22217L17.5553 6.25375" className="icon-tone" />
        <path d="M4.22266 4.22217L6.44467 6.25375" className="icon-tone" />
        <path d="M6.44531 17.5557L4.22309 19.7779" className="icon-tone" />
        <path d="M19.7773 19.7778L17.5553 17.5555" className="icon-tone" />
      </g>
    </svg>
  );
}

export function MoonIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path
          d="M12 22C17.5228 22 22 17.5228 22 12C22 11.5373 21.3065 11.4608 21.0672 11.8568C19.9289 13.7406 17.8615 15 15.5 15C11.9101 15 9 12.0899 9 8.5C9 6.13845 10.2594 4.07105 12.1432 2.93276C12.5392 2.69347 12.4627 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
          className="icon-tone"
        />
        <path d="M8.67887 21.4353C4.78852 20.0659 2 16.3586 2 12C2 6.47715 6.47715 2 12 2C12.4627 2 12.5392 2.69347 12.1432 2.93276C10.2594 4.07105 9 6.13845 9 8.5C9 9.86422 9.42027 11.1303 10.1384 12.1758" />
      </g>
    </svg>
  );
}

export function SendIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M5.796 18.204L21.512 2.488c-.988-.989-2.86-.364-6.606.884l-9.331 3.11c-2.082.694-3.123 1.041-3.439 1.804q-.112.271-.133.564c-.059.824.717 1.6 2.269 3.151l.283.283c.254.254.382.382.478.523c.19.28.297.607.31.945c.008.171-.019.35-.072.705c-.196 1.304-.294 1.956-.179 2.458c.114.495.362.938.704 1.289"
        clipRule="evenodd"
      />
      <path
        fill="currentColor"
        d="m17.498 18.486l3.13-9.392c1.25-3.745 1.873-5.617.885-6.606L5.797 18.204c.348.356.794.617 1.296.74c.5.122 1.153.033 2.46-.144l.071-.01c.369-.05.553-.075.73-.064c.32.02.63.124.898.303c.147.099.278.23.541.493l.251.251c1.51 1.51 2.266 2.265 3.067 2.226c.22-.01.438-.062.64-.151c.734-.323 1.072-1.336 1.747-3.362"
        className="icon-tone"
      />
    </svg>
  );
}

export function ReceiveIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <path
        fill="currentColor"
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
        className="icon-tone"
      />
      <path
        fill="currentColor"
        d="M8.46967 13.5303C8.17678 13.2374 8.17678 12.7626 8.46967 12.4697C8.76256 12.1768 9.23744 12.1768 9.53033 12.4697L11.25 14.1893L11.25 8C11.25 7.58579 11.5858 7.25 12 7.25C12.4142 7.25 12.75 7.58579 12.75 8V14.1893L14.4697 12.4697C14.7626 12.1768 15.2374 12.1768 15.5303 12.4697C15.8232 12.7626 15.8232 13.2374 15.5303 13.5303L12.5303 16.5303C12.2374 16.8232 11.7626 16.8232 11.4697 16.5303L8.46967 13.5303Z"
      />
    </svg>
  );
}

export function PaletteIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path d="M10.8468 21.9863C5.86713 21.413 2 17.1723 2 12.0261C2 6.48884 6.47715 2 12 2C17.5228 2 22 6.48884 22 12.0261C22 20.178 13.8385 14.4192 12.2619 16.9268C11.8674 17.5541 12.2938 18.3364 12.8168 18.8607C13.4703 19.5159 13.4703 20.5781 12.8168 21.2333C12.2938 21.7576 11.5816 22.0709 10.8468 21.9863Z" />
        <circle cx="17.5" cy="11.5" r="1.5" className="icon-tone" />
        <circle cx="6.5" cy="11.5" r="1.5" className="icon-tone" />
        <path
          d="M11 6.99976C11 7.82818 10.3284 8.49976 9.5 8.49976C8.67157 8.49976 8 7.82818 8 6.99976C8 6.17133 8.67157 5.49976 9.5 5.49976C10.3284 5.49976 11 6.17133 11 6.99976Z"
          className="icon-tone"
        />
        <path
          d="M16 7C16 7.82843 15.3284 8.5 14.5 8.5C13.6716 8.5 13 7.82843 13 7C13 6.17157 13.6716 5.5 14.5 5.5C15.3284 5.5 16 6.17157 16 7Z"
          className="icon-tone"
        />
      </g>
    </svg>
  );
}

export function CurrencyIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" className="icon-tone" />
        <path d="M12 17V17.5V18" />
        <path d="M12 6V6.5V7" />
        <path d="M15 9.5C15 8.11929 13.6569 7 12 7C10.3431 7 9 8.11929 9 9.5C9 10.8807 10.3431 12 12 12C13.6569 12 15 13.1193 15 14.5C15 15.8807 13.6569 17 12 17C10.3431 17 9 15.8807 9 14.5" />
      </g>
    </svg>
  );
}

export function WrenchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      >
        <path d="M5.54492 18.4558H5.54502" className="icon-tone" />
        <path d="M17.7418 9.01604L19.5304 7.22724C19.805 6.95274 20.2136 6.86184 20.5786 6.99434C20.9436 7.12684 21.1989 7.45854 21.2335 7.84534C21.3995 9.70144 20.6313 11.5185 19.1842 12.6927C17.7371 13.8669 15.8007 14.2443 14.0185 13.6994C13.6052 13.506 12.6506 13.6828 11.5192 14.8141C10.5293 15.8041 11.3424 16.6172 10.3525 17.6072L7.52407 20.4356C6.43057 21.5291 4.65767 21.5291 3.56427 20.4356C2.47077 19.3422 2.47077 17.5693 3.56427 16.4758L6.39267 13.6474C7.38267 12.6575 8.19577 13.4706 9.18577 12.4807C10.3171 11.3493 10.4939 10.3947 10.3005 9.98154C9.75557 8.19924 10.133 6.26294 11.3072 4.81584C12.4814 3.36874 14.2985 2.60044 16.1547 2.76644C16.5414 2.80114 16.8732 3.05644 17.0056 3.42134C17.1381 3.78644 17.0472 4.19504 16.7727 4.46954L14.984 6.25814C14.2225 7.01984 14.2225 8.25444 14.984 9.01604C15.7456 9.77744 16.9802 9.77744 17.7418 9.01604Z" />
      </g>
    </svg>
  );
}

export function ChartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path
          d="M12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22Z"
          className="icon-tone"
        />
        <path
          strokeLinejoin="round"
          d="M7 14L9.29289 11.7071C9.68342 11.3166 10.3166 11.3166 10.7071 11.7071L12.2929 13.2929C12.6834 13.6834 13.3166 13.6834 13.7071 13.2929L17 10M14.5 10H17V12.5"
        />
      </g>
    </svg>
  );
}

export function EyeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path
          d="M12 4C7.81811 4 4.97196 6.49956 3.27489 8.70433C2.42496 9.80853 2 10.3606 2 12C2 13.6394 2.42496 14.1915 3.27489 15.2957C4.97196 17.5004 7.81811 20 12 20C16.1819 20 19.028 17.5004 20.7251 15.2957C21.575 14.1915 22 13.6394 22 12C22 10.3606 21.575 9.80853 20.7251 8.70433C19.028 6.49956 16.1819 4 12 4Z"
          className="icon-tone"
        />
        <path d="M15 12C15 13.6569 13.6569 15 12 15C10.3431 15 9 13.6569 9 12C9 10.3431 10.3431 9 12 9C13.6569 9 15 10.3431 15 12Z" />
      </g>
    </svg>
  );
}

export function EyeClosedIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path d="M2 7C2 7 5 14 12 14C13.34 14 14.5334 13.7435 15.5872 13.3287C16.9547 12.7904 18.0872 11.9856 19 11.1288C21.0586 9.19661 22 7 22 7" />
        <path
          d="M12 14.0001V16.5001M15.5872 13.3288L17 15.5001M8.41281 13.3288L7 15.5001M19 11.1289L20.5 12.6289M5 11.1289L3.5 12.6289"
          className="icon-tone"
        />
      </g>
    </svg>
  );
}

export function CheckCircleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12ZM16.0303 8.96967C16.3232 9.26256 16.3232 9.73744 16.0303 10.0303L11.0303 15.0303C10.7374 15.3232 10.2626 15.3232 9.96967 15.0303L7.96967 13.0303C7.67678 12.7374 7.67678 12.2626 7.96967 11.9697C8.26256 11.6768 8.73744 11.6768 9.03033 11.9697L10.5 13.4393L12.7348 11.2045L14.9697 8.96967C15.2626 8.67678 15.7374 8.67678 16.0303 8.96967Z"
      />
    </svg>
  );
}

export function ListIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path
          d="M2 12C2 7.28595 2 4.92893 3.46447 3.46447C4.92893 2 7.28595 2 12 2C16.714 2 19.0711 2 20.5355 3.46447C22 4.92893 22 7.28595 22 12C22 16.714 22 19.0711 20.5355 20.5355C19.0711 22 16.714 22 12 22C7.28595 22 4.92893 22 3.46447 20.5355C2 19.0711 2 16.714 2 12Z"
          className="icon-tone"
        />
        <path d="M11 8H17M11 12H17M11 16H17M7 8H7.01M7 12H7.01M7 16H7.01" />
      </g>
    </svg>
  );
}

export function MenuIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path d="M20 7H4" />
        <path d="M20 12H4" className="icon-tone" />
        <path d="M20 17H4" />
      </g>
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path d="M18 6L6 18" />
        <path d="M6 6L18 18" />
      </g>
    </svg>
  );
}

export function UsersIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <circle cx="12" cy="6" r="4" fill="currentColor" />
      <ellipse cx="12" cy="17" rx="7" ry="4" fill="currentColor" />
      <g fill="currentColor" className="icon-tone">
        <circle cx="18.5" cy="7.5" r="2.5" />
        <circle cx="5.5" cy="7.5" r="2.5" />
        <path d="M20.2 20.5c1.8-.4 2.8-1.4 2.8-2.5c0-1.3-1.6-2.4-3.8-2.8c.8.8 1.3 1.7 1.3 2.8s-.1 1.6-.3 2.5M3.8 20.5c-1.8-.4-2.8-1.4-2.8-2.5c0-1.3 1.6-2.4 3.8-2.8c-.8.8-1.3 1.7-1.3 2.8s.1 1.6.3 2.5" />
      </g>
    </svg>
  );
}

export function ClockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" className="icon-tone" />
        <path strokeLinejoin="round" d="M12 8V12L14.5 14.5" />
      </g>
    </svg>
  );
}

export function ShieldCheckIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path
          d="M3 10.417C3 7.219 3 5.62 3.378 5.082C3.755 4.545 5.258 4.03 8.265 3.001L8.838 2.805C10.405 2.268 11.188 2 12 2C12.812 2 13.595 2.268 15.162 2.805L15.735 3.001C18.742 4.03 20.245 4.545 20.622 5.082C21 5.62 21 7.22 21 10.417V11.991C21 17.629 16.761 20.366 14.101 21.527C13.38 21.842 13.019 22 12 22C10.981 22 10.62 21.842 9.899 21.527C7.239 20.365 3 17.63 3 11.991V10.417Z"
          className="icon-tone"
        />
        <path strokeLinejoin="round" d="M9.5 12.4L11.214 14L14.5 10" />
      </g>
    </svg>
  );
}

export function DocumentIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-5", className)} aria-hidden>
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5">
        <path
          d="M3 10C3 6.229 3 4.343 4.172 3.172C5.343 2 7.229 2 11 2H13C16.771 2 18.657 2 19.828 3.172C21 4.343 21 6.229 21 10V14C21 17.771 21 19.657 19.828 20.828C18.657 22 16.771 22 13 22H11C7.229 22 5.343 22 4.172 20.828C3 19.657 3 17.771 3 14V10Z"
          className="icon-tone"
        />
        <path d="M8 10H16M8 14H13" />
      </g>
    </svg>
  );
}
