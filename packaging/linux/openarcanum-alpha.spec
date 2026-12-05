Name: openarcanum-alpha
Version: %{alpha_version}
Release: 0.1.alpha
Summary: OpenArcanum Shrouded Hills Linux alpha
License: GPL-3.0-or-later AND MIT AND Apache-2.0 AND BSD-3-Clause
URL: https://github.com/dev-zetta/OpenArcanum
BuildArch: x86_64
Prefix: /opt/openarcanum
AutoReqProv: no
Requires: bash, coreutils, gawk, util-linux
Requires: gtk3, nss, alsa-lib, mesa-libgbm, libdrm, libxkbcommon
Requires: libX11, libXcomposite, libXdamage, libXext, libXfixes, libXrandr, libxcb
Requires: cups-libs, dbus-libs, libgcc, libstdc++, nspr, systemd-libs

# Preserve the pinned Electron runtime and generated application bytes.
%global __os_install_post %{nil}
%global debug_package %{nil}
%global _build_id_links none
%global _binary_payload w6.zstdio

%description
Local single-player OpenArcanum alpha for the Shrouded Hills development route.
The original game and campaign data inputs are supplied by the user.

%install
mkdir -p '%{buildroot}/opt/openarcanum'
cp -a "${OPENARCANUM_RPM_PAYLOAD:?}/." '%{buildroot}/opt/openarcanum/'

%files
/opt/openarcanum
