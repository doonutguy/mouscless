#!/usr/bin/env python3
"""Stops the build when the install file can do more than .github/app-can.txt allows.

An update of a library can bring a new permission, or a part that other apps can
start, without anybody asking for it. When something new is wanted, add it to
the list in the same change, so that it is seen.
Usage: check-app.py <apk>
"""
import glob
import os
import re
import subprocess
import sys

apk = sys.argv[1]
here = os.path.dirname(os.path.abspath(__file__))


def aapt2():
    version = lambda path: [int(n) for n in re.findall(r"\d+", path.split("build-tools/")[1])]
    tools = glob.glob(os.path.join(os.environ["ANDROID_HOME"], "build-tools/[0-9]*/aapt2"))
    return max(tools, key=version)


xml = subprocess.run([aapt2(), "dump", "xmltree", "--file", "AndroidManifest.xml", apk], check=True, capture_output=True, text=True).stdout

# Each element, with its own attributes. Parts of the app sit directly in <application>.
elements = []
for line in xml.splitlines():
    if found := re.match(r"\s*E: ([\w-]+)", line):
        elements.append((found[1], {}))
    elif found := re.match(r'\s*A: (?:\S+:)?(\w+)(?:\(0x\w+\))?="?([^"\s]*)', line):
        elements[-1][1].setdefault(found[1], found[2])

can, wrong = set(), []
for tag, a in elements:
    name = a.get("name", "")
    if tag.startswith("uses-permission"):
        can.add(f"permission {name}")
    if tag in ("activity", "activity-alias", "service", "receiver", "provider") and a.get("exported") == "true":
        can.add(" ".join(filter(None, ["open", tag, name, a.get("permission") and f"only-with {a['permission']}"])))
    if tag == "application":
        wrong += [f"{switch} is on" for switch in ("debuggable", "usesCleartextTraffic", "testOnly") if a.get(switch) == "true"]
        wrong += [f"{rules} is missing" for rules in ("dataExtractionRules", "fullBackupContent") if rules not in a]
if not can:
    sys.exit("The manifest could not be read.")

allowed = {line.strip() for line in open(os.path.join(here, "app-can.txt")) if line.strip() and not line.startswith("#")}
wrong += [f"new: {line}" for line in sorted(can - allowed)]
wrong += [f"gone, so take it off the list: {line}" for line in sorted(allowed - can)]
wrong += [f"still there: {tag} {a['name']}" for tag, a in elements if a.get("name", "").endswith((".TransportBackendDiscovery", ".FirebaseInstanceIdReceiver"))]
if wrong:
    print("\n".join(sorted(can)))
    sys.exit("::error title=What the app can do has changed::" + "%0A".join(wrong))
print(f"The app can do the {len(can)} things on the list, and no more.")
