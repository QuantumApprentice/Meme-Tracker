// https://quantumapprentice.github.io/Meme-Tracker/
// github.com/QuantumApprentice/Meme-Tracker
"use strict";

let types = [
    "webm",
    "gif",
    "mp4"
];

// state
// storing favorites in an array just for start
// need to switch to some more permanent storage
let favorites = [];
let img_type  = 0;
let new_base  = null;
let base_gif  = null;
let base_webm = null;
let memelist  = null;
let filterlist= null;
let sort_dir  = 1;


let observer = lazy_loading();
init();
routing();

async function init()
{
    memelist = await load_meme_list();
    load_favorites();

    filter_dropdown();

    display_memes();
}

function routing()
{
    load_last_path();
    window.addEventListener("hashchange",()=>{
        const current_path = window.location.hash.slice(2);
        save_last_path(current_path);
        img_type = types.indexOf(current_path);

        if (img_type >= 0 && img_type < 3) {
            let btn = document.getElementById("imgtype");
            if ((img_type == 0) || (img_type == 2)) {
                btn.textContent = "Gif";
                btn.onclick = ()=>window.location.assign(`#/gif`);
            } else {
                btn.textContent = "Webm";
                btn.onclick = ()=>window.location.assign(`#/webm`);
            }
        }
        display_memes();
    });
}

function save_last_path(path)
{
    localStorage.setItem("last_used",path);
}

function load_last_path()
{
    let last = localStorage.getItem("last_used");
    if (last == "gif") {
        window.location.assign(`#/gif`);
        let btn = document.getElementById("imgtype");
        btn.textContent = "Webm";
        btn.onclick = ()=>window.location.assign(`#/webm`);
    }
}

async function load_meme_list()
{
    return fetch('./assets/Meme_Tracker_list.json').then(res=>{
        if (!res.ok) {
            throw new Error("ERROR: Unable to load Meme_Tracker_list.json");
        }
        return res.json();
    });
}

// basic lazy loading using intersection observer
// images/videos have link assigned to .url instead of .src
// returns new intersection observer, which is used to observe images
function lazy_loading()
{
    let observerCB = (entries, observer)=>{
        entries.forEach(e => {
            setTimeout(() => {
            }, 1000);
            if (e.isIntersecting) {
                // meme can be either gif or webm (or mp4 sometimes)
                // gif are handled as images
                // while webm are handled as videos
                // which makes handling errors frustrating
                // since you can't just replace a video with an image url
                let meme  = e.target;
                meme.src  = meme.url;
                if (meme instanceof HTMLMediaElement) {
                    meme.play();
                }

                //TODO: add a delay to loading to check if image
                //      is still in viewport in case the user
                //      is scrolling by really fast
                // observer.unobserve(meme);
            }
            else {
                // pause playback when vid is outside window
                // this uses waaaay less cpu when scrolling
                let meme = e.target;
                if (meme instanceof HTMLMediaElement) {
                    meme.pause();
                }
            }
        });
    };
    let observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 1.0,
    };

    let observer = new IntersectionObserver(observerCB, observerOptions);

    return observer;
}

function filter_button()
{
    // wow, this took a while to get working
    // ok so filterlist is global,
    //  this button flips filterlist between null and a list.
    //  and toggles show only filtered or not
    if (filterlist == null) {
        do_filter();
    } else {
        filter_clear();
    }
}

function do_filter()
{
    memelist.forEach((e)=>{
        if (e.meme) {
            e.meme.classList.toggle("hidden", true);
        } else {
            // there are several audio only memes
            // that don't have divs made for them yet
            // console.log("e:",e);
        }
    });

    let selected = document.getElementById("filter_dropdown").selectedIndex;
    if (selected == 0) {    // favorites
        filterlist = filter_favorites(memelist);
    } else
    if (selected == 1) {    // search
        // console.log("search");
        filterlist = filter_search(memelist);
    }

    filterlist.forEach((e)=>{
        e.meme?.classList.toggle("hidden", false);
    });
}

async function display_memes()
{
    // if current_path isn't in the types array (ie gif/webm)
    // then img_type ends up being -1 and it has to be 0 or 1
    // so the page can load
    const current_path = window.location.hash.slice(2);
    img_type = types.indexOf(current_path);
    if (img_type < 0) {
        img_type = 0;
    }

    let base = document.getElementById("base");
    memelist.forEach((e)=>{
        let basename = e.filename;
        let command  = e.memename;

        if (e.meme) {
            swap_img_type(basename, command, observer, e);
            return;
        }

        if (e.filetype == "audio") {
            return;
        }

        let created  = e.created;
        let meme     = list_meme(basename, command, created, observer, e);
        meme.id      = command;
        e.meme       = meme;
        e.command    = command;

        base.append(meme);
    });
}

// hides or shows images/vids based on url type.
// if images aren't loaded in one type or the other
// then that type's image is loaded into a meme and prepended
// prepend needed to keep the new meme in front of the buttons and labels
function swap_img_type(basename, command, observer, e)
{
    if (img_type == 0) {    //webm
        if (e.gif) {
            e.gif.classList.toggle("hidden", true);
        }
        if (e.webm) {
            e.webm.classList.toggle("hidden", false);
        } else {
            let w = create_meme_webm(basename, command, observer);
            e.webm = w;
            e.meme.prepend(w);
        }
    } else
    if (img_type == 1) {    //gif
        if (e.webm) {
            e.webm.classList.toggle("hidden", true);
        }
        if (e.gif) {
            e.gif.classList.toggle("hidden", false);
        } else {
            let g = create_meme_gif(basename, command, observer);
            e.gif = g;
            e.meme.prepend(g);
        }
    }
}

// creates the basic div containing
//  the image,
//  the overlay,
//  and several descriptive elements
function list_meme(basename, command, created, observer, json)
{
    let meme;
    if (types[img_type] == "webm") {
        meme = create_meme_webm(basename, command, observer, json.ratio);
        json.webm = meme;
    }
    if (types[img_type] == "gif") {
        meme = create_meme_gif(basename, command, observer, json.ratio);
        json.gif = meme;
    }
    if (types[img_type] == "mp4") {
        meme = create_meme_mp4(basename, command, observer, json.ratio);
    }

    let div = document.createElement("div");
    div.className = "meme";

    div.append(meme);
    add_basename(      div, basename);
    add_created_date(  div, created );
    add_command_button(div, command );

    return div;
}

//TODO: this is being kept in case I need
//      to reference canvas commands to
//      manipulate individual video frames
//      from a supported media type
//  Delete when I find a better place to save it
async function greenscreen(video, canvas)
{
    setTimeout(() => {
        greenscreen(video, canvas);
    }, 100);
    if (video.src == "") {
        return;
    }
    if (video.videoWidth < 1) {
        return;
    }
    if (video.paused) {
        return;
    }
    let w = video.videoWidth;
    let h = video.videoHeight;
    canvas.width  = w;
    canvas.height = h;

    let ctx1  = canvas.getContext("2d");
    let ctx2  = canvas.getContext("2d");

    ctx1.drawImage(video, 0,0,w,h);
    const frame = ctx1.getImageData(0,0,w,h);
    const data  = frame.data;

    // loop through the image pixels
    // and convert anything vaguelly green to clear alpha
    for (let i = 0; i < data.length; i++) {
        const r = data[i +0];
        const g = data[i +1];
        const b = data[i +2];
        if ((g > 250) && (r < 60) && (b < 60)) {
            data[i+3] = 0; //alpha channel on image
        }
    }
    ctx2.putImageData(frame, 0, 0);
}

//TODO: Delete this when I finish messing with
//      the greenscreen stuff
function create_meme_mp4(basename, command, observer, ratio)
{
    let vid     = document.createElement("video");
    vid.url     = `./memes/mp4/${basename}.mp4`;
    observer.observe(vid);
    vid.loop    = true;
    vid.muted   = true;
    vid.volume  = 0.5;
    vid.style   = `aspect-ratio: ${ratio}`;     // forces box size to correct ratio before image is loaded
    vid.play();

    // apparently each image needs its own canvas
    // or else all the image draws crossover onto each other
    let canvas = document.createElement("canvas");
    setTimeout(() => {
        greenscreen(vid, canvas);
    }, 200);

    // mute/unmute on click
    // TODO: restart playback on click?
    vid.addEventListener("click", (e)=>{
        // navigator.clipboard.writeText(`!${command}`);
        e.currentTarget.muted = !e.currentTarget.muted;
    });

    // mute on mouseout
    vid.addEventListener("mouseout", (e)=>{
        e.currentTarget.muted = true;
    });

    let meme = document.createElement("div");
    meme.className = "meme";
    meme.appendChild(vid);
    meme.appendChild(canvas);

    return meme;
}

function create_meme_webm_vid(basename, command, observer, ratio)
{
    let vid    = document.createElement("video");
    vid.url    = `./memes/webm/${basename}.webm`;
    vid.id     = command;
    observer.observe(vid);
    vid.loop   = true;
    vid.muted  = true;
    vid.volume = 0.5;
    vid.fav    = favorites.includes(vid.id);
    vid.style   = `aspect-ratio: ${ratio}`;     // forces box size to correct ratio before image is loaded

    // TODO: restart playback on click?
    // mute/unmute on click
    vid.addEventListener("ended", (e)=>{
        //TODO: delete this?
        // don't think this is ever used since overlay does this now
        console.log("e:",e);
        e.muted = true;
    })
    vid.addEventListener("click", (e)=>{
        e.currentTarget.muted = !e.currentTarget.muted;
    });

    return vid;
}

// create_meme_webm() and the create_meme_gif()
// both create a video/image element and a div element
// assign the className and any mouse functions to the video/image
// returns the div with the image appended
function create_meme_webm(basename, command, observer, ratio)
{
    let vid = create_meme_webm_vid(basename, command, observer, ratio);

    let meme = document.createElement("div");
    // mute on mouseout
    // attaching the event to the containing div
    // prevents it from firing when hovering the overly
    meme.addEventListener("mouseleave", ()=>{
        vid.muted = true;
    });

    meme.className = 'underlay';
    meme.appendChild(vid);
    add_overlay_vid(vid, meme);

    return meme;
}
function create_meme_gif_img(basename, command, observer, ratio)
{
    let img = document.createElement("img");
    img.url = `./memes/gif/${basename}.gif`;
    img.id  = command;
    img.fav = favorites.includes(img.id);
    img.style = `aspect-ratio: ${ratio}`;     // forces box size to correct ratio before image is loaded
    observer.observe(img);

    // copy gif link to the clipboard for pasting around town
    img.addEventListener("click", async ()=>{
        try {
            await navigator.clipboard.writeText(img.src);

            // tooltip popup indicating gif link has been copied to clipboard
            tooltip("Link Copied", img.parentElement);

        } catch (error) {
            console.error(error.message);
        }
    });

    return img;
}
function create_meme_gif(basename, command, observer, ratio)
{
    let img = create_meme_gif_img(basename, command, observer, ratio);

    let meme = document.createElement("div");
    meme.className = 'meme';
    meme.appendChild(img);
    add_overlay_img(img,meme);

    return meme;
}

// the user name of the person who requested/created this meme
// TODO: none of the memes currently have a listed creator
// this should be drawn from a separate txt file or database
// during the Meme_Tracker_list.json creation process
function add_username(div, user)
{
    let username_txt = document.createElement("div");
    username_txt = `Created by: ${user == undefined ? "Unknown" : user}`;

    div.append(username_txt);
}

// file name of the meme file itself, no extension
// TODO: right now this is used for identifying the meme
// for others to search for, but this sucks as a search
// Need to add tags and a search system
function add_basename(div, basename)
{
    let basename_txt = document.createElement("div");
    basename_txt.className = 'text';
    basename_txt.innerText = `${basename}`;

    div.append(basename_txt);
}

// date the meme was created on
// TODO: right now this is read from the meme file itself,
// but for the meme economy I need to track this separately
function add_created_date(div, date)
{
    let created_txt = document.createElement("div");
    created_txt.innerText = `Created: ${date.slice(0,10)}`;

    div.append(created_txt);
}

function clipboard_img()
{
    let clipboard = document.createElement("img");
    clipboard.src = "assets/clipboard.svg";
    clipboard.className = 'clipboard';
    clipboard.alt = "Copy to clipboard";
    return clipboard;
}

// copy meme shortcut to clipboard for use in chat
function add_command_button(div, command)
{
    let button = document.createElement("button");
    button.innerText = `${command}`;
    button.append(clipboard_img());

    button.onclick = async ()=>{
        try {
            await navigator.clipboard.writeText(`!${command}`);

            // tooltip popup indicating command has been copied to clipboard
            tooltip(`!${command}`, button);
        } catch (error) {
            console.error(error.message);
        }
    }
    div.append(button);
}

function add_audio_buttons(overlay, vid)
{
    let mute_icon = document.createElement("img");
    mute_icon.src = "assets/sound_off.svg";
    mute_icon.className = 'sound_off';

    vid.onclick = ()=>{
        mute_icon.style.visibility = vid.muted ? "visible" : "hidden";
    }
    // hide mute icon and unmute vid when overlay is clicked directly
    overlay.onclick = ()=>{
        vid.muted = !vid.muted;
        mute_icon.style.visibility = vid.muted ? "visible" : "hidden";
    }
    // display mute icon on mouseleave (which is also when mute is triggered)
    overlay.addEventListener("mouseleave", ()=>{
        // attaching the event to the containing overlay
        // prevents it from firing when hovering the overly
        // have to use stopPropagation() on button elements
        // to prevent clicks from falling through
        mute_icon.style.visibility = "visible";
    });

    mute_icon.className ="audio_icon";
    overlay.append(mute_icon);

    let volume = document.createElement("input");
    volume.className = "volume";
    volume.type      = "range";
    volume.min       = 0.00;
    volume.max       = 1.00;
    volume.step      = 0.01;
    volume.value     = 0.50;

    volume.addEventListener("input", (e)=>{
        vid.volume = e.target.value;
    });
    volume.onclick = (e)=>{
        e.stopPropagation();
    }

    overlay.append(volume);
}

function add_heart(id)
{
    let heart_icon = document.createElement("button");
    heart_icon.className = "heart";
    heart_icon.innerHTML =
        `<svg viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>`;

    heart_icon.onclick = (e)=>{
        e.stopPropagation();
        // storing favorites in an array just for start
        // need to switch to some more permanent storage
        let fav = favorites.includes(id);
        if (fav == true) {
            let idx = favorites.indexOf(id);
            if (idx >= 0) {
                favorites.splice(idx, 1);
            }
            fav = false;
        } else {
            favorites.push(id);
            fav = true;
        }
        save_favorites();
        heart_icon.classList.toggle("is_fav", fav);

        // if the filterlist is active, then re-apply the filter
        // this removes favorited items when clicking the heart while in favorites mode
        if (filterlist == null) {
            return;
        }
        do_filter();
    }

    heart_icon.classList.toggle("is_fav", favorites.includes(id));
    return heart_icon;
}

function add_overlay_img(img, meme)
{
    // let overlay = document.createElement("div");
    // overlay.className = "overlay";
    // add_heart(overlay, img);
    // meme.append(overlay);

    //TODO: review this at some point
    // adding the overlay div makes it difficult to click through
    // so for now just add the heart directly instead of
    // adding the extra layer to hold a bunch of stuff
    meme.append(add_heart(img.id));
}

function add_overlay_vid(vid, meme)
{
    let overlay = document.createElement("div");
    overlay.className = "overlay";

    add_audio_buttons(overlay, vid);
    overlay.append(add_heart(vid.id));

    meme.append(overlay);
}

function save_favorites()
{
    let fav_string = JSON.stringify(favorites);
    localStorage.setItem("favorites", fav_string);
}

function load_favorites()
{
    let fav = localStorage.getItem("favorites");
    if (fav == null) {
        return;
    }

    try {
        favorites = JSON.parse(fav);
    } catch (error) {
        console.log("ERROR: Loading favorites failed:",error);
        if (!Array.isArray(fav)) {
            favorites = [];
        }
    }
}

//TODO: track how many times a user has clicked the
//      copy to clipboard button and track that
//      as frequently used memes?
//  Do I really want to track that?
//  Seems more useful to track what's pasted in chat.
// oh yeah, somebody wanted 2 favorites lists:
//  most clicked, last clicked, and favorite
function filter_favorites(meme_list)
{
    let list = meme_list.filter((e)=>{
        if (favorites.includes(e.memename)) {
            return true;
        }
    });

    return list;
}

function filter_search(meme_list)
{
    let searchval = document.getElementById("search").value.toLowerCase();
    // console.log("search:",searchval);

    let list = meme_list.filter((e)=>{
        // console.log("e:",e);
        if (e.filename.toLowerCase().includes(searchval)) {
            return true;
        }
        if (e.command?.toLowerCase().includes(searchval)) {
            return true;
        }
    });

    return list;
}

function filter_dropdown()
{
    let selected = document.getElementById("filter_dropdown").selectedIndex;
    // console.log("dropping down", selected);

    //TODO: sanitize input
    // favorites
    if (selected == 0) {
        document.getElementById("search")?.remove();
        filter_clear();
    } else
    // search
    if (selected == 1) {
        let search_box   = document.createElement("input");
        search_box.type  = "text";
        search_box.id    = "search";
        search_box.style = "position: fixed; z-index: 2; inset:120px auto auto auto;"
        search_box.oninput = do_filter;
        search_box.value = "";

        let base = document.getElementById("base");
        base.append(search_box);

        search_box.focus();
        search_box.select();

        filter_clear();
    }
}

function filter_clear()
{
    filterlist = null;
    memelist.forEach((e)=>{
        if (e.meme) {
            e.meme.classList.toggle("hidden", false);
        } else {
            // there are several audio only memes
            // that don't have divs made for them yet
            // console.log("e:",e);
        }
    });
}

// pressing sort button a second time will invert the sort direction
function sort_button()
{
    // console.log("sorting");
    sort_dir = sort_dir * -1;

    let selection = document.getElementById("sort_dropdown").selectedIndex;
    if (selection == 0) {       // sort by command string
        memelist.sort((a,b)=>{
            if (a.command?.toLowerCase() < b.command?.toLowerCase()) {
                return -1 * sort_dir;
            }
            if (a.command?.toLowerCase() > b.command?.toLowerCase()) {
                return  1 * sort_dir;
            }
            return 0;
        });
    }
    if (selection == 1) {       // sort by created on date
        memelist.sort((a,b)=>{
            if (a.created.slice(0,10) < b.created.slice(0,10)) {
                return -1 * sort_dir;
            }
            if (a.created.slice(0,10) > b.created.slice(0,10)) {
                return  1 * sort_dir;
            }
            return 0;
        });
    }
    if (selection == 2) {       // sort by favorite or not
        memelist.sort((a,b)=>{
            if (favorites.includes(a.memename)) {
                return  1 * sort_dir;
            } else {
                return -1 * sort_dir;
            }
        });
    }


    // localeCompare() version
    // TODO: delete? it does the same as above
    //       and doesn't appear to be significantly different in speed
    // memelist.sort((a,b)=>{
    //     let compare = a.created.slice(0,10).localeCompare(b.created.slice(0,10));
    //     if (compare < 0) {
    //         return -1;
    //     }
    //     if (compare > 0) {
    //         return 1;
    //     }
    // });

    display_sort();
}

// // BakerStaunch
// // : Like I have a sort like this: 
// const GENERAL_COLLATOR = new Intl.Collator(undefined, {
//     sensitivity: 'base', numeric: true
// });
// function compareStrings(s1, s2)
// {
//     if (!s1) s1 = '';
//     if (!s2) s2 = '';
//     return GENERAL_COLLATOR.compare(s1, s2);
// }
// // Then I might make a function like 
// function compareMemes(a, b)
// {
//     return compareStrings(a.author, b.author)
//         || compareStrings(a.created, b.created);
// }


// clear the innerHTML for base
// and append the newly sorted list of memes
function display_sort()
{
    let base = document.getElementById("base");
    base.innerHTML = "";

    memelist.forEach((e)=>{
        if (e.filetype == "audio") {
            return;
        }

        if (e.meme) {
            base.append(e.meme);
            return;
        }

        // if meme hasn't already been created
        // create it and append
        let basename = e.filename;
        let command  = e.memename;
        let created  = e.created;
        let meme     = list_meme(basename, command, created, observer, e);
        meme.id      = command;
        e.meme       = meme;
        e.command    = command;

        base.append(meme);
    });

}

// tooltip popup
// fades for 2 seconds and is deleted after
function tooltip(text, append)
{
    let tooltip = document.createElement("div");
    tooltip.className = "tooltip";
    tooltip.innerText = `${text}`;
    append.append(tooltip);

    // delete tooltip after 2 seconds
    setTimeout(() => {
        tooltip.remove();
    }, 2000);
}