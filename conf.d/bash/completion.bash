if [[ $- == *i* && -r "{{ system_brew_prefix }}/etc/profile.d/bash_completion.sh" ]] &&
    ! declare -F _get_comp_words_by_ref >/dev/null; then
    source "{{ system_brew_prefix }}/etc/profile.d/bash_completion.sh"
fi
