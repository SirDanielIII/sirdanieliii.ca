export function enableChecklist(main) {
    for (const item of main.querySelectorAll('.ingredients li')) {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        label.append(checkbox, ...item.childNodes);
        item.append(label);
    }
}
