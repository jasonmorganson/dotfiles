if [[ $- == *i* ]]; then
    HISTFILE="${XDG_STATE_HOME:-$HOME/.local/state}/bash/history"
    export -n HISTFILE
    [[ -d ${HISTFILE%/*} ]] || mkdir -p "${HISTFILE%/*}"
fi
