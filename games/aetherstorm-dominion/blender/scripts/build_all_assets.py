import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from gen_environment import build_environment
from gen_covenant import build_all_covenant
from gen_void_choir import build_all_void_choir
from gen_scrap_horde import build_all_scrap_horde
from gen_chronos import build_all_chronos
from gen_seraphim import build_all_seraphim
from gen_corsairs import build_all_corsairs
from gen_wargear_and_apex import build_wargear_and_props


def main():
    root_dir = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
    build_environment(root_dir)
    build_all_covenant(root_dir)
    build_all_void_choir(root_dir)
    build_all_scrap_horde(root_dir)
    build_all_chronos(root_dir)
    build_all_seraphim(root_dir)
    build_all_corsairs(root_dir)
    build_wargear_and_props(root_dir)
    print("ALL 6 FACTIONS + APEX + WARGEAR + ENV BLENDER ASSETS EXPORTED!")


if __name__ == "__main__":
    main()
