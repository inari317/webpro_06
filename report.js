"use strict";
// ===== Webプログラミング レポート用システム =====
// 1. 友達の遅刻ランキング（/chikoku）
// 2. パーマ記録（/perm）
// 3. 写真の撮影メモ帳（/photo）
// どのシステムも，京葉線データベースアプリ（keiyo2）と同じリソース名・ページ遷移にそろえている．
// データは変数（配列）に記録する．サーバを止めると追加・変更した内容は消える．

const express = require("express");
const app = express();

app.set('view engine', 'ejs');
app.use("/public", express.static(__dirname + "/public"));
app.use(express.urlencoded({ extended: true }));

// トップページ（3つのシステムへのリンク）
app.get("/", (req, res) => {
  res.redirect('/public/report_index.html');
});

// 存在しない番号が指定されたときに使う
function notFound( res, back ) {
  res.status(404).render('notfound', { back: back });
}

// 入力エラー（400）や対象記録の不一致（409）のときに使う
function renderError( res, status, title, message, back ) {
  res.status(status).render('error', {
    title: title,
    heading: title,
    message: message,
    back: back
  });
}

// URLの番号パラメータが配列の有効な添字（0以上の10進整数かつ範囲内）か確かめる
function parseIndex( value, list ) {
  if( typeof value !== "string" || !/^\d+$/.test( value ) ) return null;
  const index = Number( value );
  if( !Number.isSafeInteger( index ) || index < 0 || index >= list.length ) return null;
  return index;
}

// 必須の文字列項目が空でないか確かめる
function parseRequiredText( value ) {
  if( typeof value !== "string" || value.trim() === "" ) return null;
  return value;
}

// 任意の文字列項目を確かめる（未送信は空文字として扱う）
function parseOptionalText( value ) {
  if( value === undefined ) return "";
  if( typeof value !== "string" ) return null;
  return value;
}

// 日付文字列が実在する YYYY-MM-DD 形式か確かめる
function parseDateString( value ) {
  if( typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test( value ) ) return null;
  const parts = value.split("-");
  const year = Number( parts[0] );
  const month = Number( parts[1] );
  const day = Number( parts[2] );
  const dt = new Date( Date.UTC( year, month - 1, day ) );
  if( dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day ) {
    return null;
  }
  return value;
}

// 文字列が範囲内の10進整数か確かめて数値に変換する
function parseIntegerInRange( value, min, max ) {
  if( typeof value !== "string" || !/^\d+$/.test( value ) ) return null;
  const num = Number( value );
  if( !Number.isSafeInteger( num ) || num < min ) return null;
  if( max !== undefined && num > max ) return null;
  return num;
}

// 文字列が指定値以上の有限な小数（整数含む）か確かめて数値に変換する
function parseDecimalMin( value, min ) {
  if( typeof value !== "string" || !/^\d+(?:\.\d+)?$/.test( value ) ) return null;
  const num = Number( value );
  if( !Number.isFinite( num ) || num < min ) return null;
  return num;
}

// 更新・削除時に対象の記録が入れ替わっていないか（別タブ削除による添字ずれ）をIDで確かめる
function isMatchingRecord( row, rawId ) {
  if( typeof rawId !== "string" || !/^\d+$/.test( rawId ) ) return false;
  const expectedId = Number( rawId );
  return Number.isSafeInteger( expectedId ) && row.id === expectedId;
}

function validateChikokuBody( body ) {
  const b = body || {};
  const name = parseRequiredText( b.name );
  const date = parseDateString( b.date );
  const subject = parseRequiredText( b.subject );
  const minutes = parseIntegerInRange( b.minutes, 1 );
  const excuse = parseOptionalText( b.excuse );
  if( name === null || date === null || subject === null || minutes === null || excuse === null ) {
    return null;
  }
  return { name: name, date: date, subject: subject, minutes: minutes, excuse: excuse };
}

function validatePermBody( body ) {
  const b = body || {};
  const date = parseDateString( b.date );
  const salon = parseRequiredText( b.salon );
  const style = parseRequiredText( b.style );
  const price = parseIntegerInRange( b.price, 0 );
  const days = ( b.days === undefined || b.days === "" ) ? 0 : parseIntegerInRange( b.days, 0 );
  const rating = parseIntegerInRange( b.rating, 1, 5 );
  if( date === null || salon === null || style === null || price === null || days === null || rating === null ) {
    return null;
  }
  return { date: date, salon: salon, style: style, price: price, days: days, rating: rating };
}

function validatePhotoBody( body ) {
  const b = body || {};
  const title = parseRequiredText( b.title );
  const place = parseRequiredText( b.place );
  const date = parseDateString( b.date );
  const fvalue = parseDecimalMin( b.fvalue, 0.7 );
  const shutter = parseRequiredText( b.shutter );
  const iso = parseIntegerInRange( b.iso, 50 );
  const comment = parseOptionalText( b.comment );
  if( title === null || place === null || date === null || fvalue === null || shutter === null || iso === null || comment === null ) {
    return null;
  }
  return { title: title, place: place, date: date, fvalue: fvalue, shutter: shutter, iso: iso, comment: comment };
}

// 新しいIDを決める（今あるIDの最大値+1）
// ※ 授業のスライドの「配列の長さ+1」だと，削除したあとにIDが重複するため
function nextId( list ) {
  let max = 0;
  for( let row of list ) {
    if( row.id > max ) max = row.id;
  }
  return max + 1;
}


// =====================================================
// 1. 友達の遅刻ランキング
// =====================================================
let chikoku = [
  { id:1, name:"佐藤", date:"2026-10-06", subject:"データサイエンス", minutes:15, excuse:"電車が遅れた" },
  { id:2, name:"鈴木", date:"2026-10-08", subject:"微分積分", minutes:40, excuse:"寝坊" },
  { id:3, name:"佐藤", date:"2026-10-13", subject:"英語理解基礎", minutes:25, excuse:"学食が混んでた" },
  { id:4, name:"高橋", date:"2026-10-20", subject:"Webプログラミング", minutes:5, excuse:"教室を間違えた" },
  { id:5, name:"鈴木", date:"2026-11-05", subject:"数学基礎補充", minutes:30, excuse:"寝坊（2回目）" },
];

// 一覧（ランキング＋記録一覧）
app.get("/chikoku", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  // 名前ごとに遅刻回数と合計分数を集計する
  // 通常オブジェクト（{}）だと constructor や toString などの継承プロパティと衝突するため Map を使う
  const total = new Map();
  for( let row of chikoku ) {
    if( !total.has( row.name ) ) {
      total.set( row.name, { name: row.name, count: 0, minutes: 0 } );
    }
    const entry = total.get( row.name );
    entry.count += 1;
    entry.minutes += row.minutes;
  }
  let ranking = Array.from( total.values() );
  // 合計分数が多い順に並べる
  ranking.sort( (a, b) => b.minutes - a.minutes );
  res.render('chikoku', { data: chikoku, ranking: ranking });
});

// Create（フォームの表示）
app.get("/chikoku/create", (req, res) => {
  res.redirect('/public/chikoku_new.html');
});

// Edit（編集フォームの表示）
app.get("/chikoku/edit/:number", (req, res) => {
  const number = parseIndex( req.params.number, chikoku );
  if( number === null ) return notFound( res, '/chikoku' );
  res.render('chikoku_edit', { id: number, data: chikoku[ number ] });
});

// Delete（削除の確認ページの表示）
app.get("/chikoku/delete/:number", (req, res) => {
  const number = parseIndex( req.params.number, chikoku );
  if( number === null ) return notFound( res, '/chikoku' );
  res.render('chikoku_delete', { id: number, data: chikoku[ number ] });
});

// Read（詳細表示）
app.get("/chikoku/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, chikoku );
  if( number === null ) return notFound( res, '/chikoku' );
  res.render('chikoku_detail', { id: number, data: chikoku[ number ] });
});

// Create（新規登録の処理）
app.post("/chikoku", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const validated = validateChikokuBody( req.body );
  if( validated === null ) {
    return renderError( res, 400, "入力内容に誤りがあります", "必須項目・日付・遅れた時間（1以上の整数）を正しく入力してください．", "/chikoku" );
  }
  const newdata = {
    id: nextId( chikoku ),
    name: validated.name,
    date: validated.date,
    subject: validated.subject,
    minutes: validated.minutes,
    excuse: validated.excuse
  };
  chikoku.push( newdata );
  console.log( chikoku );
  res.redirect('/chikoku');
});

// Update（更新の処理）
app.post("/chikoku/update/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, chikoku );
  if( number === null ) return notFound( res, '/chikoku' );
  if( !isMatchingRecord( chikoku[number], req.body && req.body.record_id ) ) {
    return renderError( res, 409, "更新できませんでした", "対象の記録がすでに変更または削除されています．一覧に戻って開き直してください．", "/chikoku" );
  }
  const validated = validateChikokuBody( req.body );
  if( validated === null ) {
    return renderError( res, 400, "入力内容に誤りがあります", "必須項目・日付・遅れた時間（1以上の整数）を正しく入力してください．", "/chikoku" );
  }
  chikoku[number].name = validated.name;
  chikoku[number].date = validated.date;
  chikoku[number].subject = validated.subject;
  chikoku[number].minutes = validated.minutes;
  chikoku[number].excuse = validated.excuse;
  console.log( chikoku );
  res.redirect('/chikoku/' + number);
});

// Delete（削除の処理）
app.post("/chikoku/delete/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, chikoku );
  if( number === null ) return notFound( res, '/chikoku' );
  if( !isMatchingRecord( chikoku[number], req.body && req.body.record_id ) ) {
    return renderError( res, 409, "削除できませんでした", "対象の記録がすでに変更または削除されています．一覧に戻って開き直してください．", "/chikoku" );
  }
  chikoku.splice( number, 1 );
  res.redirect('/chikoku');
});


// =====================================================
// 2. パーマ記録
// =====================================================
let perm = [
  { id:1, date:"2026-08-02", salon:"美容室A", style:"クリームパーマ（波巻き）", price:13200, days:30, rating:3 },
  { id:2, date:"2026-09-05", salon:"美容室A", style:"クリームパーマ（ツイスト）", price:14300, days:35, rating:4 },
  { id:3, date:"2026-10-10", salon:"美容室B", style:"クリームパーマ（プードル）", price:15400, days:28, rating:5 },
];

// 一覧（かけた日が新しい順）
app.get("/perm", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  // 並べ替えても詳細ページへのリンクが正しくなるように，配列の番号（number）を一緒に持たせる
  let list = [];
  for( let i = 0; i < perm.length; i++ ) {
    list.push( { number: i, row: perm[i] } );
  }
  // 日付は "YYYY-MM-DD" の文字列なので，文字列の比較で新しい順に並べられる
  list.sort( (a, b) => {
    if( a.row.date < b.row.date ) return 1;
    if( a.row.date > b.row.date ) return -1;
    return 0;
  });
  // もった日数の平均（日数が入っている記録だけで計算）
  let sum = 0;
  let count = 0;
  for( let row of perm ) {
    if( row.days > 0 ) {
      sum += row.days;
      count += 1;
    }
  }
  let average = 0;
  if( count > 0 ) average = Math.round( sum / count );
  res.render('perm', { list: list, average: average });
});

// Create（フォームの表示）
app.get("/perm/create", (req, res) => {
  res.redirect('/public/perm_new.html');
});

// Edit（編集フォームの表示）
app.get("/perm/edit/:number", (req, res) => {
  const number = parseIndex( req.params.number, perm );
  if( number === null ) return notFound( res, '/perm' );
  res.render('perm_edit', { id: number, data: perm[ number ] });
});

// Delete（削除の確認ページの表示）
app.get("/perm/delete/:number", (req, res) => {
  const number = parseIndex( req.params.number, perm );
  if( number === null ) return notFound( res, '/perm' );
  res.render('perm_delete', { id: number, data: perm[ number ] });
});

// Read（詳細表示）
app.get("/perm/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, perm );
  if( number === null ) return notFound( res, '/perm' );
  res.render('perm_detail', { id: number, data: perm[ number ] });
});

// Create（新規登録の処理）
app.post("/perm", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const validated = validatePermBody( req.body );
  if( validated === null ) {
    return renderError( res, 400, "入力内容に誤りがあります", "必須項目・日付・料金（0以上の整数）・もった日数（0以上の整数）・満足度（1〜5の整数）を正しく入力してください．", "/perm" );
  }
  const newdata = {
    id: nextId( perm ),
    date: validated.date,
    salon: validated.salon,
    style: validated.style,
    price: validated.price,
    days: validated.days,             // 空欄のときは 0（まだ分からない）になる
    rating: validated.rating
  };
  perm.push( newdata );
  console.log( perm );
  res.redirect('/perm');
});

// Update（更新の処理）
app.post("/perm/update/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, perm );
  if( number === null ) return notFound( res, '/perm' );
  if( !isMatchingRecord( perm[number], req.body && req.body.record_id ) ) {
    return renderError( res, 409, "更新できませんでした", "対象の記録がすでに変更または削除されています．一覧に戻って開き直してください．", "/perm" );
  }
  const validated = validatePermBody( req.body );
  if( validated === null ) {
    return renderError( res, 400, "入力内容に誤りがあります", "必須項目・日付・料金（0以上の整数）・もった日数（0以上の整数）・満足度（1〜5の整数）を正しく入力してください．", "/perm" );
  }
  perm[number].date = validated.date;
  perm[number].salon = validated.salon;
  perm[number].style = validated.style;
  perm[number].price = validated.price;
  perm[number].days = validated.days;
  perm[number].rating = validated.rating;
  console.log( perm );
  res.redirect('/perm/' + number);
});

// Delete（削除の処理）
app.post("/perm/delete/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, perm );
  if( number === null ) return notFound( res, '/perm' );
  if( !isMatchingRecord( perm[number], req.body && req.body.record_id ) ) {
    return renderError( res, 409, "削除できませんでした", "対象の記録がすでに変更または削除されています．一覧に戻って開き直してください．", "/perm" );
  }
  perm.splice( number, 1 );
  res.redirect('/perm');
});


// =====================================================
// 3. 写真の撮影メモ帳
// =====================================================
let photo = [
  { id:1, title:"夕方の新宿駅", place:"新宿駅西口", date:"2026-09-20", fvalue:2.8, shutter:"1/125", iso:800, comment:"人の流れを止めたかった．もう少し速くてもよかった" },
  { id:2, title:"学食の窓際", place:"千葉工大 津田沼キャンパス", date:"2026-10-15", fvalue:4.0, shutter:"1/250", iso:200, comment:"逆光でも顔が暗くならなかった" },
  { id:3, title:"夜の大久保通り", place:"大久保通り", date:"2026-11-03", fvalue:1.8, shutter:"1/60", iso:3200, comment:"ノイズが多い．三脚があればISOを下げられた" },
];

// 一覧
app.get("/photo", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  res.render('photo', { data: photo });
});

// Create（フォームの表示）
app.get("/photo/create", (req, res) => {
  res.redirect('/public/photo_new.html');
});

// Edit（編集フォームの表示）
app.get("/photo/edit/:number", (req, res) => {
  const number = parseIndex( req.params.number, photo );
  if( number === null ) return notFound( res, '/photo' );
  res.render('photo_edit', { id: number, data: photo[ number ] });
});

// Delete（削除の確認ページの表示）
app.get("/photo/delete/:number", (req, res) => {
  const number = parseIndex( req.params.number, photo );
  if( number === null ) return notFound( res, '/photo' );
  res.render('photo_delete', { id: number, data: photo[ number ] });
});

// Read（詳細表示）
app.get("/photo/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, photo );
  if( number === null ) return notFound( res, '/photo' );
  res.render('photo_detail', { id: number, data: photo[ number ] });
});

// Create（新規登録の処理）
app.post("/photo", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const validated = validatePhotoBody( req.body );
  if( validated === null ) {
    return renderError( res, 400, "入力内容に誤りがあります", "必須項目・日付・F値（0.7以上の数値）・ISO感度（50以上の整数）を正しく入力してください．", "/photo" );
  }
  const newdata = {
    id: nextId( photo ),
    title: validated.title,
    place: validated.place,
    date: validated.date,
    fvalue: validated.fvalue,
    shutter: validated.shutter,
    iso: validated.iso,
    comment: validated.comment
  };
  photo.push( newdata );
  console.log( photo );
  res.redirect('/photo');
});

// Update（更新の処理）
app.post("/photo/update/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, photo );
  if( number === null ) return notFound( res, '/photo' );
  if( !isMatchingRecord( photo[number], req.body && req.body.record_id ) ) {
    return renderError( res, 409, "更新できませんでした", "対象の記録がすでに変更または削除されています．一覧に戻って開き直してください．", "/photo" );
  }
  const validated = validatePhotoBody( req.body );
  if( validated === null ) {
    return renderError( res, 400, "入力内容に誤りがあります", "必須項目・日付・F値（0.7以上の数値）・ISO感度（50以上の整数）を正しく入力してください．", "/photo" );
  }
  photo[number].title = validated.title;
  photo[number].place = validated.place;
  photo[number].date = validated.date;
  photo[number].fvalue = validated.fvalue;
  photo[number].shutter = validated.shutter;
  photo[number].iso = validated.iso;
  photo[number].comment = validated.comment;
  console.log( photo );
  res.redirect('/photo/' + number);
});

// Delete（削除の処理）
app.post("/photo/delete/:number", (req, res) => {
  // 本来ならここにDBとのやり取りが入る
  const number = parseIndex( req.params.number, photo );
  if( number === null ) return notFound( res, '/photo' );
  if( !isMatchingRecord( photo[number], req.body && req.body.record_id ) ) {
    return renderError( res, 409, "削除できませんでした", "対象の記録がすでに変更または削除されています．一覧に戻って開き直してください．", "/photo" );
  }
  photo.splice( number, 1 );
  res.redirect('/photo');
});


app.listen(8080, () => console.log("Example app listening on port 8080!"));
