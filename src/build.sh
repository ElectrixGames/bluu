#!/bin/sh
# Builds each game's single page in public/ from its parts in src/.
# Usage: sh src/build.sh            (all games)
#        sh src/build.sh pulse-dash (one game)
# The parts are joined in the order listed below. Never edit the built .html in public/ by hand.
cd "$(dirname "$0")" || exit 1
build() { name=$1; shift; out=../public/$name.html; ( cd "$name" && cat "$@" ) > "$out" || exit 1
  python3 -c "import re,sys;h=open('$out').read();open('/tmp/_chk.js','w').write(re.findall(r'<script>([\s\S]*?)</script>',h)[0])" && node --check /tmp/_chk.js && echo "built public/$name.html"; }
want=${1:-all}
[ "$want" = all ] || [ "$want" = pulse-dash ] && build pulse-dash a.html b_engine.js c_levels.js d_audio.js e_render.js f_game.js g_editor.js h_ui.js
[ "$want" = all ] || [ "$want" = bluucraft ]  && build bluucraft a.html c1_core.js c2_tex.js c3_world.js c3b_structs.js c4_mesh.js c5_gl.js c6_ents.js c7_systems.js c8_player.js c9_ui.js c10_audio.js c11_main.js c13_net.js c12_boot.js
[ "$want" = all ] || [ "$want" = juke-rush ]  && build juke-rush a.html b_gl.js c_models.js d_audio.js e_game.js f_ui.js
[ "$want" = all ] || [ "$want" = rune-mines ] && build rune-mines a.html b_gl.js c_world.js d_char.js e_audio.js f_cut.js g_game.js h_ui.js
[ "$want" = all ] || [ "$want" = seed-sling ] && build seed-sling a.html b_gl.js c_world.js d_models.js e_audio.js f_game.js f2_prog.js f3_social.js f4_polish.js g_ui.js
exit 0
